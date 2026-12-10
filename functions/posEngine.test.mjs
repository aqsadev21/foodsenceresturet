import assert from "node:assert/strict";
import test from "node:test";
import { executePos } from "./lib/functions/posEngine.js";
import { balance, expectedCash, newDraft, quote } from "./lib/functions/posModel.js";

const at = "2026-12-10T09:00:00.000Z";
const day = "2026-12-10";
const branch = "Gulberg, Lahore";
const cashier = { uid: "cashier1", name: "Cashier", role: "Cashier" };
const chef = { uid: "chef1", name: "Chef", role: "Chef" };
const manager = { uid: "manager1", name: "Manager", role: "Manager" };
const waiter = { uid: "waiter1", name: "Waiter", role: "Waiter" };
const stockPath = "restaurantPrivate/stock";
const shifts = "posRegisters/";

function testStore(deduction = "Kitchen") {
  const stock = {
    id: "stock-a",
    Item: "Cheese",
    Ingredient: "Cheese",
    Branch: branch,
    Unit: "kg",
    Quantity: "5",
    Minimum: "1",
  };
  const settings = {
    "pos-settings": [{ id: "config", "Deduct stock": deduction, "Service %": "5" }],
  };
  const docs = new Map(
    Object.entries({
      "menu/dish-1": {
        id: "dish-1",
        name: "Cheese Pizza",
        available: true,
        category: "Pizza",
        image: "/food/pizza.jpg",
        sizes: [
          { name: "Medium", price: 1000 },
          { name: "Large", price: 1500, recipe: { Cheese: 1 } },
        ],
        ingredients: "Cheese",
        recipe: { Cheese: 0.5 },
      },
      "restaurantPublic/pos-settings": { rows: settings["pos-settings"] },
      [stockPath]: { rows: [stock] },
    }),
  );
  const store = {
    settings,
    read(path) {
      return structuredClone(docs.get(path));
    },
    stock() {
      return store.read(stockPath).rows[0].Quantity;
    },
    order(key) {
      return store.read("orders/" + key);
    },
    async submit(actor, command, commandId = crypto.randomUUID()) {
      const writes = [];
      const tx = {
        async get(path) {
          return store.read(path);
        },
        async tableOrders(branch, table) {
          return [...docs]
            .filter(
              ([key, order]) =>
                key.startsWith("orders/") && order.branch === branch && order.table === table,
            )
            .map(([, order]) => structuredClone(order));
        },
        recordStockMovements(rows) {
          rows.forEach((row) => writes.push(() => docs.set("movements/" + row.id, row)));
        },
        set(path, value) {
          writes.push(() => docs.set(path, structuredClone(value)));
        },
        remove(path) {
          writes.push(() => docs.delete(path));
        },
      };
      const result = await executePos(tx, actor, { role: actor.role, commandId, command }, at);
      writes.forEach((write) => write());
      return result;
    },
  };
  return store;
}
function cart(type = "Dine-in", size = "Medium") {
  return {
    ...newDraft(branch, type),
    table: type === "Dine-in" ? "T-01" : "",
    items: [{ id: crypto.randomUUID(), dishId: "dish-1", size, quantity: 1, note: "Extra crispy" }],
  };
}
const command = (store, draft, subtotal, options = {}) => ({
  kind: "submit",
  draft,
  expected: quote(store.settings, draft, day, subtotal, options.order),
  revision: options.order?.pos.revision ?? 0,
  tenders: options.tenders ?? [],
  ...(options.holdId ? { holdId: options.holdId } : {}),
});
const cash = (amount, received = amount) => ({ method: "Cash", amount, received, reference: "" });
const card = (amount, reference = "483712932331") => ({
  method: "Card",
  amount,
  received: 0,
  reference,
});
const existing = (order, items = []) => ({
  ...newDraft(order.branch, order.type),
  table: order.table,
  existing: order.id,
  items,
});

test("uses trusted prices, a single table ticket, and one deduction per submitted line", async () => {
  const store = testStore();
  const draft = cart();
  const input = command(store, draft, 100000);
  await assert.rejects(
    store.submit(cashier, { ...input, expected: { ...input.expected, total: 1 } }),
    /prices|Prices/,
  );
  assert.equal(store.stock(), "5");
  const { id } = await store.submit(cashier, input, "first-submit");
  assert.deepEqual(await store.submit(cashier, input, "first-submit"), { id, lowStock: [] });
  assert.equal(store.stock(), "4.5");
  await assert.rejects(store.submit(cashier, input), /already been sent/);
  await assert.rejects(
    store.submit(cashier, command(store, cart(), 100000)),
    /already has an open order/,
  );
  const order = store.order(id);
  assert.equal(order.pos.bill.tax, 10000);
  assert.equal(order.pos.bill.service, 5000);
  assert.equal(order.lines[0].note, "Extra crispy");
  for (const [from, to] of [
    ["Pending", "Preparing"],
    ["Preparing", "Ready"],
  ]) {
    await store.submit(chef, { kind: "status", id, from, to });
  }
  const extra = existing(store.order(id), cart("Dine-in", "Large").items);
  await store.submit(waiter, command(store, extra, 150000, { order: store.order(id) }));
  assert.equal(store.order(id).status, "Preparing");
  assert.equal(store.order(id).lines.length, 2);
  assert.equal(store.order(id).lines[1].posBatch, 2);
  assert.equal(store.stock(), "3.5");
  await store.submit(waiter, { kind: "requestBill", id });
  assert.equal(store.order(id).billed, true);
});

test("records split and partial payments with cash change and deducts configured stock on settlement", async () => {
  const store = testStore("Paid");
  const { id: shift } = await store.submit(cashier, { kind: "open", branch, amount: 100000 });
  const draft = cart("Takeaway");
  await assert.rejects(
    store.submit(waiter, command(store, draft, 100000, { tenders: [cash(30000)] })),
    /cannot perform/,
  );
  await assert.rejects(
    store.submit(
      cashier,
      command(store, draft, 100000, { tenders: [card(10000, "4111 1111 1111 1111")] }),
    ),
    /without card details/,
  );
  const { id } = await store.submit(
    cashier,
    command(store, draft, 100000, { tenders: [cash(30000, 50000), card(10000)] }),
  );
  const before = store.order(id);
  assert.equal(before.pos.payments[0].change, 20000);
  assert.equal(balance(before.pos), 70000);
  assert.equal(store.stock(), "5");
  const settle = command(store, existing(before), 0, {
    order: before,
    tenders: [card(70000, "terminal-07")],
  });
  await store.submit(cashier, settle, "settle");
  await store.submit(cashier, settle, "settle");
  await assert.rejects(store.submit(cashier, settle), /changed/);
  assert.equal(store.order(id).paid, true);
  assert.equal(store.stock(), "4.5");
  assert.equal(expectedCash(store.read(shifts + shift)), 130000);
  await store.submit(cashier, {
    kind: "cash",
    direction: "deposit",
    id: shift,
    amount: 10000,
    reason: "Float",
  });
  await store.submit(cashier, {
    kind: "cash",
    direction: "withdraw",
    id: shift,
    amount: 20000,
    reason: "Deposit to safe",
  });
  await store.submit(manager, { kind: "close", id: shift, amount: 119500 });
  const register = store.read(shifts + shift);
  assert.equal(register.actual - expectedCash(register), -500);
  assert.equal(register.closedBy, "Manager");
});
test("isolates held orders, rolls back failed payment, and records a single refund", async () => {
  const store = testStore();
  const draft = cart("Takeaway");
  const held = await store.submit(cashier, { kind: "hold", draft });
  await assert.rejects(store.submit(waiter, { kind: "discard", id: held.id }), /unavailable/);
  await assert.rejects(
    store.submit(
      cashier,
      command(store, draft, 100000, { tenders: [cash(110000)], holdId: held.id }),
    ),
    /Open your cash register/,
  );
  assert.equal(store.stock(), "5");
  assert.ok(store.read("posHeld/" + held.id));
  await store.submit(cashier, { kind: "open", branch, amount: 0 });
  const { id } = await store.submit(
    cashier,
    command(store, draft, 100000, { tenders: [cash(110000)], holdId: held.id }),
  );
  assert.equal(store.read("posHeld/" + held.id), undefined);
  assert.equal(store.stock(), "4.5");
  const shift = await store.submit(manager, { kind: "open", branch, amount: 160000 });
  const refund = {
    kind: "refund",
    id,
    revision: store.order(id).pos.revision,
    reason: "Customer cancelled",
  };
  await assert.rejects(store.submit(cashier, refund), /cannot perform/);
  await store.submit(manager, refund, "refund");
  await store.submit(manager, refund, "refund");
  assert.equal(store.order(id).status, "Cancelled");
  assert.equal(store.order(id).pos.refund.amount, 110000);
  assert.equal(store.stock(), "5");
  assert.equal(store.read(shifts + shift.id).cashRefunds, 110000);
});
test("tracks delivery dispatch and completion using the kitchen ticket", async () => {
  const store = testStore();
  const draft = {
    ...cart("Delivery"),
    customer: "Customer",
    phone: "+92 300 123 4567",
    address: "Lahore",
    delivery: 20000,
  };
  const { id } = await store.submit(cashier, command(store, draft, 100000));
  await assert.rejects(
    store.submit(cashier, { kind: "delivery", id, to: "Out for delivery" }),
    /ready/,
  );
  await store.submit(chef, { kind: "status", id, from: "Pending", to: "Preparing" });
  await store.submit(chef, { kind: "status", id, from: "Preparing", to: "Ready" });
  await store.submit(cashier, { kind: "delivery", id, to: "Out for delivery" });
  await store.submit(cashier, { kind: "delivery", id, to: "Delivered" });
  assert.equal(store.order(id).status, "Completed");
  assert.equal(store.order(id).pos.deliveryStatus, "Delivered");
  assert.equal(store.order(id).pos.bill.total, 130000);
});
