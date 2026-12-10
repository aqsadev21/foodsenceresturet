import type { Dish, Line, Order, Role, Status } from "../src/data.js";
import type { RecordRow } from "../src/store.js";
import {
  activeDiscounts,
  asPos,
  balance,
  branchList,
  deliveryStages,
  dishPrice,
  expectedCash,
  maxAmount,
  methods,
  occupies,
  paidAmount,
  pricing,
  quote,
  restaurantDate,
  tableList,
} from "./posModel.js";
import type {
  Actor,
  Bill,
  Draft,
  Held,
  Payment,
  PosOrder,
  PosRequest,
  PosResult,
  Records,
  Register,
  Tender,
} from "./posModel.js";

export interface PosTransaction {
  get<T>(path: string): Promise<T | undefined>;
  tableOrders(branch: string, table: string): Promise<Order[]>;
  recordStockMovements(rows: RecordRow[]): void;
  set(path: string, value: object): void;
  remove(path: string): void;
}
export class PosError extends Error {
  constructor(
    message: string,
    readonly code:
      | "invalid-argument"
      | "permission-denied"
      | "failed-precondition" = "failed-precondition",
  ) {
    super(message);
  }
}
function check(value: unknown, message: string, code?: PosError["code"]): asserts value {
  if (!value) throw new PosError(message, code);
}
const roles: Record<"write" | "pay" | "register" | "supervise", Role[]> = {
  write: ["Admin", "Cashier", "Waiter"],
  pay: ["Admin", "Cashier"],
  register: ["Admin", "Cashier", "Manager"],
  supervise: ["Admin", "Manager"],
};
function allow(actor: Actor, eligible: Role[]) {
  check(
    eligible.includes(actor.role),
    "This role cannot perform that POS action.",
    "permission-denied",
  );
}
function string(value: unknown, length: number) {
  check(
    typeof value === "string" && value.length <= length,
    "A text field is missing or too long.",
    "invalid-argument",
  );
  return value.trim();
}
function id(value: unknown) {
  check(
    typeof value === "string" && /^[a-zA-Z0-9_-]{1,200}$/.test(value),
    "Invalid record ID.",
    "invalid-argument",
  );
  return value;
}
function amount(value: unknown, minimum = 0, maximum = maxAmount): asserts value is number {
  check(
    typeof value === "number" &&
      Number.isSafeInteger(value) &&
      value >= minimum &&
      value <= maximum,
    "Enter a valid amount in Pakistani rupees.",
    "invalid-argument",
  );
}
function draftFrom(input: Draft): Draft {
  check(
    input && typeof input === "object" && ["Dine-in", "Takeaway", "Delivery"].includes(input.type),
    "Choose an order type.",
    "invalid-argument",
  );
  check(Array.isArray(input.items) && input.items.length <= 30, "An order accepts up to 30 lines.");
  amount(input.delivery);
  const items = input.items.map((item) => {
    check(item && typeof item === "object", "Invalid item.", "invalid-argument");
    amount(item.quantity, 1, 99);
    return {
      id: id(item.id),
      dishId: id(item.dishId),
      size: string(item.size, 80),
      note: string(item.note, 240),
      quantity: item.quantity,
    };
  });
  check(new Set(items.map((item) => item.id)).size === items.length, "Duplicate order line.");
  return {
    id: id(input.id),
    branch: string(input.branch, 100),
    type: input.type,
    table: input.type === "Dine-in" ? string(input.table, 40) : "",
    customer: string(input.customer, 150),
    phone: string(input.phone, 40),
    address: input.type === "Delivery" ? string(input.address, 600) : "",
    pickup: input.type === "Takeaway" ? string(input.pickup, 120) : "",
    note: string(input.note, 240),
    delivery: input.type === "Delivery" ? input.delivery : 0,
    discountId: input.discountId ? id(input.discountId) : "",
    items,
    ...(input.existing ? { existing: id(input.existing) } : {}),
  };
}
const slotKey = (uid: string, branch: string) =>
  encodeURIComponent(uid) + "~" + encodeURIComponent(branch);
const settingsKeys = ["branches", "table-records", "taxes", "discounts", "pos-settings"];

async function settings(tx: PosTransaction): Promise<Records> {
  const docs = await Promise.all(
    settingsKeys.map((key) =>
      tx.get<{ rows: RecordRow[] }>(
        (["branches", "discounts"].includes(key) ? "restaurantPrivate/" : "restaurantPublic/") +
          key,
      ),
    ),
  );
  return Object.fromEntries(
    settingsKeys.flatMap((key, index) => (docs[index] ? [[key, docs[index]!.rows]] : [])),
  );
}
async function loadOrder(tx: PosTransaction, key: string): Promise<PosOrder> {
  const order = asPos(await tx.get<Order>("orders/" + id(key)));
  check(order, "This POS order is unavailable.");
  return order;
}
async function loadRegister(tx: PosTransaction, uid: string, branch: string) {
  const slot = await tx.get<{ id: string }>("posRegisterSlots/" + slotKey(uid, branch));
  const shift = slot && (await tx.get<Register>("posRegisters/" + slot.id));
  return shift && !shift.closed ? shift : undefined;
}
async function requireRegister(tx: PosTransaction, actor: Actor, branch: string) {
  const register = await loadRegister(tx, actor.uid, branch);
  check(register, "Open your cash register for this branch before recording cash.");
  return register;
}
function checkedPayment(tender: Tender, actor: Actor, at: string, register?: Register): Payment {
  check(tender && methods.includes(tender.method), "Choose a payment method.", "invalid-argument");
  amount(tender.amount, 1);
  const method = tender.method;
  const reference = method === "Cash" ? "" : string(tender.reference, 80);
  if (method === "Cash") {
    check(register, "Open your branch register to record cash.");
    amount(tender.received, tender.amount);
  } else {
    check(
      reference.length >= (method === "Card" ? 6 : 2),
      "Enter the confirmed transaction reference for " + method + ".",
    );
    const candidates = reference.match(/\d(?:[ -]?\d){12,18}/g) ?? [];
    check(
      !candidates.some((candidate) => {
        const digits = candidate.replace(/\D/g, "");
        const checksum = [...digits].reverse().reduce((sum, digit, index) => {
          const value = Number(digit) * (index % 2 ? 2 : 1);
          return sum + (value > 9 ? value - 9 : value);
        }, 0);
        return checksum % 10 === 0;
      }),
      "Use a transaction reference without card details.",
    );
  }
  const received = method === "Cash" ? tender.received : tender.amount;
  return {
    method,
    amount: tender.amount,
    received,
    change: received - tender.amount,
    reference,
    recordedAt: at,
    cashier: actor.name,
    cashierUid: actor.uid,
    registerId: method === "Cash" ? register!.id : "",
  };
}
const fixedStock = (units: number) => Math.round(units * 1_000_000) / 1_000_000;

async function updateStock(tx: PosTransaction, order: PosOrder, at: string, restore = false) {
  const { stockNeeds, stockApplied } = order.pos;
  const deltas = Object.entries(restore ? stockApplied : stockNeeds)
    .map(
      ([ingredient, needed]) =>
        [
          ingredient,
          fixedStock(restore ? -needed : needed - (stockApplied[ingredient] ?? 0)),
        ] as const,
    )
    .filter(([, quantity]) => quantity !== 0);
  if (!deltas.length) return [];
  check(deltas.length <= 400, "This order has too many distinct stock ingredients.");
  const stock = await tx.get<{ rows: RecordRow[] }>("restaurantPrivate/stock");
  const next = [...(stock?.rows ?? [])];
  const logged: RecordRow[] = [];
  const low: string[] = [];
  for (const [ingredient, quantity] of deltas) {
    const matches = next.filter(
      (row) => row.Branch === order.branch && row.Ingredient === ingredient,
    );
    check(matches.length === 1, `Configure one stock row for ${ingredient} at ${order.branch}.`);
    const row = matches[0];
    const remaining = fixedStock(Number(row.Quantity) - quantity);
    check(
      Number.isFinite(remaining) && remaining >= 0,
      `Insufficient stock for ${row.Item} at ${order.branch}.`,
    );
    next[next.indexOf(row)] = { ...row, Quantity: String(remaining) };
    logged.push({
      id: `${order.id}-${order.pos.revision}-${logged.length}`,
      Item: row.Item,
      Change: String(-quantity),
      Unit: row.Unit,
      Reference: order.id,
      Date: restaurantDate(at),
    });
    if (remaining < Number(row.Minimum)) low.push(row.Item);
  }
  order.pos.stockApplied = restore ? {} : { ...stockNeeds };
  tx.set("restaurantPrivate/stock", { rows: next });
  tx.recordStockMovements(logged);
  return low;
}

function orderLines(
  draft: Draft,
  dishes: (Dish | undefined)[],
  batch: number,
  stockNeeds: Record<string, number>,
) {
  return draft.items.map((item, index): Line => {
    const dish = dishes[index];
    const price = dishPrice(dish, item.size);
    check(
      dish?.available && price,
      "A dish or variation is no longer available. Review the order.",
    );
    const variant = dish.sizes.find((size) => size.name === item.size);
    const recipe = { ...dish.recipe, ...variant?.recipe };
    for (const [ingredient, quantity] of Object.entries(recipe)) {
      if (
        !dish.ingredients.split(", ").includes(ingredient) ||
        !Number.isFinite(quantity) ||
        quantity <= 0
      )
        continue;
      stockNeeds[ingredient] = fixedStock((stockNeeds[ingredient] ?? 0) + quantity * item.quantity);
    }
    return {
      key: item.id,
      dishId: dish.id,
      name: dish.name,
      size: item.size,
      image: dish.image.length <= 512 && !dish.image.startsWith("data:") ? dish.image : "",
      quantity: item.quantity,
      price: price / 100,
      note: item.note,
      posBatch: batch,
      posCategory: dish.category,
    };
  });
}
function sameBill(left: Bill, right: Bill) {
  return right && (Object.keys(left) as (keyof Bill)[]).every((key) => left[key] === right[key]);
}

async function submit(
  tx: PosTransaction,
  actor: Actor,
  command: Extract<PosRequest["command"], { kind: "submit" }>,
  at: string,
) {
  allow(actor, roles.write);
  const draft = draftFrom(command.draft);
  check(
    Array.isArray(command.tenders) && command.tenders.length <= 8,
    "Use up to eight payment entries.",
  );
  if (command.tenders.length) allow(actor, roles.pay);
  if (actor.role === "Waiter")
    check(draft.type === "Dine-in", "Waiters can submit dine-in orders only.");
  const key = draft.existing ?? "POS-" + draft.id;
  const [records, previous, dishes] = await Promise.all([
    settings(tx),
    tx.get<Order>("orders/" + key),
    Promise.all(draft.items.map((item) => tx.get<Dish>("menu/" + item.dishId))),
  ]);
  if (!draft.existing && previous)
    throw new PosError("This cart has already been sent. Open it from POS orders.");
  const saved = asPos(previous);
  if (draft.existing) {
    check(
      saved && saved.pos.revision === command.revision,
      "This order changed on another terminal. Reopen it before submitting.",
    );
    check(saved.status !== "Cancelled" && !saved.pos.refund, "This order has been closed.");
    check(
      saved.branch === draft.branch && saved.type === draft.type && saved.table === draft.table,
      "The original order details changed.",
    );
    if (draft.items.length) {
      check(
        saved.type === "Dine-in" && ["Pending", "Preparing", "Ready"].includes(saved.status),
        "Additional items can only be sent to an active dine-in order.",
      );
    }
    if (actor.role === "Waiter")
      check(draft.items.length > 0, "Use Request bill on the table order.");
  } else {
    check(draft.items.length > 0, "Add at least one item.");
    check(branchList(records).includes(draft.branch), "Choose an active branch.");
    if (draft.type === "Delivery") {
      check(
        draft.customer &&
          draft.address &&
          /^[+()\d -]{7,40}$/.test(draft.phone) &&
          draft.phone.replace(/\D/g, "").length >= 7,
        "Enter the delivery name, phone number and address.",
      );
    }
    if (draft.type === "Dine-in") {
      const table = tableList(records, draft.branch).find((entry) => entry.id === draft.table);
      check(
        table && !["Unavailable", "Occupied"].includes(table.status),
        "Choose an available table.",
      );
      const claim = "posTableClaims/" + slotKey(draft.branch, draft.table);
      const [occupants] = await Promise.all([
        tx.tableOrders(draft.branch, draft.table),
        tx.get(claim),
      ]);
      check(
        !occupants.some(occupies),
        "This table already has an open order. Open that order to add items.",
      );
      tx.set(claim, { id: key });
    }
  }
  check(
    draft.items.length || command.tenders.length,
    "Add items or record an outstanding payment.",
  );
  const day = restaurantDate(at);
  if (draft.discountId && draft.items.length)
    check(
      activeDiscounts(records, day).some((option) => option.id === draft.discountId),
      "That discount is no longer active.",
    );
  const batch = (saved?.pos.batch ?? 0) + (draft.items.length ? 1 : 0);
  const needs = Object.assign(
    Object.create(null) as Record<string, number>,
    saved?.pos.stockNeeds ?? {},
  );
  const lines = orderLines(draft, dishes, batch, needs);
  const allLines = [...(saved?.lines ?? []), ...lines];
  check(
    allLines.length <= 100 && new Set(allLines.map((line) => line.key)).size === allLines.length,
    "The order has too many lines or an item has already been sent.",
  );
  const subtotal = lines.reduce(
    (sum, line) => sum + Math.round(line.price * 100) * line.quantity,
    0,
  );
  const bill = quote(records, draft, day, subtotal, saved);
  amount(bill.total, 0);
  check(
    sameBill(bill, command.expected),
    "Prices, discounts or taxes changed. Review the updated total and try again.",
  );
  const register = command.tenders.some((tender) => tender?.method === "Cash")
    ? await requireRegister(tx, actor, draft.branch)
    : undefined;
  const payments = command.tenders.map((tender) => checkedPayment(tender, actor, at, register));
  const allPayments = [...(saved?.pos.payments ?? []), ...payments];
  check(allPayments.length <= 80, "This order has reached its payment-entry limit.");
  const references = allPayments
    .filter((entry) => entry.reference)
    .map((entry) => entry.method + ":" + entry.reference.toLowerCase());
  check(
    new Set(references).size === references.length,
    "That transaction reference has already been recorded on this order.",
  );
  const paid = allPayments.reduce((total, payment) => total + payment.amount, 0);
  check(paid <= bill.total, "Payment exceeds the outstanding balance.");
  if (command.holdId) {
    const held = await tx.get<Held>("posHeld/" + id(command.holdId));
    check(
      held?.ownerUid === actor.uid && held.draft.id === draft.id,
      "This held order is unavailable.",
    );
    tx.remove("posHeld/" + held.id);
  }
  const rates = pricing(records, draft, day);
  const order: PosOrder = {
    id: key,
    ownerUid: saved?.ownerUid ?? actor.uid,
    type: draft.type,
    branch: draft.branch,
    table: draft.table,
    created: saved?.created ?? at,
    customer: saved?.customer ?? draft.customer,
    address: saved?.address ?? draft.address,
    note: saved?.note ?? draft.note,
    email: "",
    lines: allLines,
    status: saved?.status ?? "Pending",
    history: saved?.history ?? [{ status: "Pending", at }],
    payment: allPayments.length
      ? [...new Set(allPayments.map((payment) => payment.method))].join(" + ")
      : bill.total
        ? "Payment due"
        : "No payment due",
    paid: paid === bill.total,
    billed: Boolean(saved?.billed || payments.length),
    coupon: "",
    tax: rates.taxBps / 10_000,
    discount: rates.discountBps / 10_000,
    pos: {
      revision: (saved?.pos.revision ?? 0) + 1,
      batch,
      preparedThrough: saved?.pos.preparedThrough ?? 0,
      cashier: saved?.pos.cashier ?? actor.name,
      cashierUid: saved?.pos.cashierUid ?? actor.uid,
      phone: saved?.pos.phone ?? draft.phone,
      pickup: saved?.pos.pickup ?? draft.pickup,
      deliveryStatus: saved?.pos.deliveryStatus ?? "Pending",
      bill,
      payments: allPayments,
      stockPoint: saved?.pos.stockPoint ?? rates.stockPoint,
      stockNeeds: { ...needs },
      stockApplied: { ...saved?.pos.stockApplied },
    },
  };
  if (draft.items.length && saved?.status === "Ready") {
    order.status = "Preparing";
    order.history = [...order.history, { status: order.status, at }];
  }
  const lowStock =
    order.pos.stockPoint === "Kitchen" || order.paid ? await updateStock(tx, order, at) : [];
  if (register) {
    register.cashSales += payments
      .filter((payment) => payment.method === "Cash")
      .reduce((sum, payment) => sum + payment.amount, 0);
    tx.set("posRegisters/" + register.id, register);
  }
  tx.set("orders/" + key, order);
  return { id: key, lowStock };
}

export function nextPosStatus(order: PosOrder, role: Role): Status | undefined {
  if (role === "Waiter" && order.type !== "Dine-in") return;
  if (["Admin", "Chef"].includes(role)) {
    if (order.status === "Pending" || order.status === "Confirmed") return "Preparing";
    if (order.status === "Preparing") return "Ready";
  }
  if (
    order.status === "Ready" &&
    (role === "Admin" || role === "Waiter" || (role === "Chef" && order.type !== "Dine-in"))
  )
    return "Completed";
}

export async function executePos(
  tx: PosTransaction,
  actor: Actor,
  request: PosRequest,
  at = new Date().toISOString(),
): Promise<PosResult> {
  check(
    request &&
      typeof request === "object" &&
      request.command &&
      typeof request.command === "object",
    "Enter a valid POS request.",
    "invalid-argument",
  );
  const requestId = id(request.commandId);
  const command = request.command;
  const receiptPath = "posCommands/" + actor.uid + "~" + requestId;
  const signature = JSON.stringify(command);
  const prior = await tx.get<{ signature: string; result: PosResult }>(receiptPath);
  if (prior) {
    check(prior.signature === signature, "This command ID was already used.");
    return prior.result;
  }
  let result: PosResult;
  switch (command.kind) {
    case "submit":
      result = await submit(tx, actor, command, at);
      break;
    case "hold": {
      allow(actor, roles.write);
      const draft = draftFrom(command.draft);
      check(draft.items.length > 0, "Add an item before holding the order.");
      if (actor.role === "Waiter")
        check(draft.type === "Dine-in", "Waiters can hold dine-in orders only.");
      const heldId = actor.uid + "_" + draft.id;
      tx.set("posHeld/" + heldId, {
        id: heldId,
        ownerUid: actor.uid,
        saved: at,
        draft,
      } satisfies Held);
      result = { id: heldId };
      break;
    }
    case "discard": {
      allow(actor, roles.write);
      const key = id(command.id);
      const held = await tx.get<Held>("posHeld/" + key);
      check(held?.ownerUid === actor.uid, "This held order is unavailable.");
      tx.remove("posHeld/" + key);
      result = { id: key };
      break;
    }
    case "open": {
      allow(actor, roles.register);
      const branch = string(command.branch, 100);
      amount(command.amount);
      check(branchList(await settings(tx)).includes(branch), "Choose an active branch.");
      check(
        !(await loadRegister(tx, actor.uid, branch)),
        "You already have a register open for this branch.",
      );
      const register: Register = {
        id: actor.uid + "_" + requestId,
        ownerUid: actor.uid,
        cashier: actor.name,
        branch,
        opened: at,
        opening: command.amount,
        cashSales: 0,
        cashRefunds: 0,
        deposits: 0,
        withdrawals: 0,
        movements: [],
      };
      tx.set("posRegisters/" + register.id, register);
      tx.set("posRegisterSlots/" + slotKey(actor.uid, branch), { id: register.id });
      result = { id: register.id };
      break;
    }
    case "cash":
    case "close": {
      allow(actor, roles.register);
      const register = await tx.get<Register>("posRegisters/" + id(command.id));
      check(register && !register.closed, "This register session is closed.");
      check(
        register.ownerUid === actor.uid || roles.supervise.includes(actor.role),
        "Choose your own register.",
        "permission-denied",
      );
      amount(command.amount, command.kind === "cash" ? 1 : 0);
      if (command.kind === "close") {
        register.actual = command.amount;
        register.closed = at;
        register.closedBy = actor.name;
        tx.remove("posRegisterSlots/" + slotKey(register.ownerUid, register.branch));
      } else {
        const reason = string(command.reason, 150);
        check(
          reason && (command.direction === "deposit" || command.direction === "withdraw"),
          "Choose a movement and enter a reason.",
        );
        check(
          register.movements.length < 500,
          "Close this register before recording another movement.",
        );
        if (command.direction === "withdraw") {
          check(
            command.amount <= expectedCash(register),
            "The withdrawal exceeds the expected cash.",
          );
          register.withdrawals += command.amount;
        } else register.deposits += command.amount;
        register.movements.push({
          at,
          kind: command.direction,
          amount: command.amount,
          actor: actor.name,
          reason,
        });
      }
      tx.set("posRegisters/" + register.id, register);
      result = { id: register.id };
      break;
    }
    case "requestBill":
    case "status":
    case "delivery":
    case "refund": {
      const order = await loadOrder(tx, command.id);
      const sale = order.pos;
      let lowStock: string[] | undefined;
      switch (command.kind) {
        case "requestBill":
          allow(actor, roles.write);
          check(
            order.type === "Dine-in" && order.status !== "Cancelled" && !sale.refund,
            "This table order is closed.",
          );
          order.billed = true;
          break;
        case "status": {
          const next = nextPosStatus(order, actor.role);
          const cancel =
            command.to === "Cancelled" &&
            ["Admin", "Cashier"].includes(actor.role) &&
            order.status === "Pending" &&
            !sale.payments.length;
          check(
            command.from === order.status && (cancel || next === command.to),
            "This kitchen ticket has moved or the action is unavailable.",
          );
          sale.revision++;
          if (cancel) lowStock = await updateStock(tx, order, at, true);
          order.status = command.to;
          if (command.to === "Ready") sale.preparedThrough = sale.batch;
          order.history = [...order.history, { status: command.to, at }];
          break;
        }
        case "delivery":
          allow(actor, roles.pay);
          check(
            order.type === "Delivery" && order.status !== "Cancelled" && !sale.refund,
            "This delivery is closed.",
          );
          check(
            ["Ready", "Completed"].includes(order.status) &&
              deliveryStages[deliveryStages.indexOf(sale.deliveryStatus) + 1] === command.to &&
              command.to,
            "Mark the kitchen ticket ready before advancing delivery in sequence.",
          );
          sale.deliveryStatus = command.to;
          if (command.to === "Delivered" && order.status !== "Completed") {
            order.status = "Completed";
            order.history = [...order.history, { status: "Completed", at }];
          }
          sale.revision++;
          break;
        case "refund": {
          allow(actor, roles.supervise);
          check(
            !sale.refund && paidAmount(sale) > 0 && sale.revision === command.revision,
            "The order changed or has already been refunded.",
          );
          const reason = string(command.reason, 150);
          check(reason, "Enter a refund reason.");
          const cash = sale.payments
            .filter((payment) => payment.method === "Cash")
            .reduce((sum, payment) => sum + payment.amount, 0);
          const register = cash ? await requireRegister(tx, actor, order.branch) : undefined;
          if (register) {
            check(
              cash <= expectedCash(register),
              "The register does not have enough expected cash for the refund.",
            );
            register.cashRefunds += cash;
            tx.set("posRegisters/" + register.id, register);
          }
          sale.refund = {
            amount: paidAmount(sale),
            at,
            reason,
            cashier: actor.name,
            registerId: register?.id ?? "",
          };
          order.paid = false;
          sale.revision++;
          if (order.status === "Pending") {
            lowStock = await updateStock(tx, order, at, true);
            order.status = "Cancelled";
            order.history = [...order.history, { status: "Cancelled", at }];
          }
          break;
        }
      }
      tx.set("orders/" + order.id, order);
      result = { id: order.id, ...(lowStock ? { lowStock } : {}) };
      break;
    }
    default:
      throw new PosError("Unknown POS action.", "invalid-argument");
  }
  tx.set(receiptPath, { signature, result, created: at });
  return result;
}
