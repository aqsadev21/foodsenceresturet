import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { categories as menuCategories, categoryLabel, localTime, useStored } from "../data";
import { getRows } from "../Management";
import type { Dish, OrderType } from "../data";
import { useApp } from "../store";
import { Badge, Empty, Icon, Modal } from "../ui";
import type { IconName } from "../ui";
import {
  activeDiscounts,
  asPos,
  branchList,
  currency,
  dishPrice,
  newDraft,
  occupies,
  paisa,
  paidAmount,
  quote,
  restaurantDate,
  subtotalFor,
  tableList,
  methods,
} from "../../functions/posModel";
import type { Bill, Draft, DraftItem, Method, PosOrder, Tender } from "../../functions/posModel";
import {
  BillDetails,
  orderNumber,
  PosErrorMessage,
  PosReceipt,
  useHeldOrders,
  usePosMutation,
  useRegisters,
} from "./PosShared";

const types: OrderType[] = ["Dine-in", "Takeaway", "Delivery"];
const categoryIcons: Record<string, IconName> = {
  BBQ: "fire",
  Rice: "rice",
  Burgers: "burger",
  Pizza: "pizza",
  Karahi: "chef",
  Desserts: "star",
  Beverages: "card",
  "Chinese Food": "chef",
  "Chinese Drinks": "card",
};
const serviceIcons: Record<OrderType, IconName> = {
  "Dine-in": "grid",
  Takeaway: "bag",
  Delivery: "pin",
};

function draftForOrder(order: PosOrder): Draft {
  return {
    ...newDraft(order.branch, order.type),
    existing: order.id,
    table: order.table,
    customer: order.customer,
    phone: order.pos.phone,
    address: order.address,
    pickup: order.pos.pickup,
    note: order.note,
  };
}

export function Terminal() {
  const { menu, orders, records, session, uid, menuReady, tell, firebase } = useApp();
  const waiter = session?.role === "Waiter";
  const selectedId = new URLSearchParams(window.location.hash.split("?")[1]).get("order");
  const selectedOrder = asPos(orders.find((order) => order.id === selectedId));
  const branches = branchList(records);
  const fresh = (branch = branches[0] ?? "", type: OrderType = waiter ? "Dine-in" : "Takeaway") =>
    newDraft(branch, type);
  const [savedDraft, saveDraft] = useStored(
    "pos-draft-" + uid,
    () => ({ draft: fresh(), holdId: "" }),
    false,
  );
  const [requestedOrder, setRequestedOrder] = useState(selectedId);
  const { draft: storedDraft, holdId: storedHold } = savedDraft;
  const linkedOriginal = useMemo(
    () => (selectedOrder ? draftForOrder(selectedOrder) : undefined),
    [selectedOrder?.id],
  );
  const [linkedDraft, setLinkedDraft] = useState<Draft>();
  const draft = requestedOrder ? (linkedDraft ?? linkedOriginal ?? storedDraft) : storedDraft;
  const holdId = requestedOrder ? "" : storedHold;
  function update(draft: Draft, holdId = storedHold) {
    if (requestedOrder) setLinkedDraft(draft);
    else saveDraft({ draft, holdId });
  }
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [details, setDetails] = useState(false);
  const [editing, setEditing] = useState<{ dish: Dish; item?: DraftItem }>();
  const [checkout, setCheckout] = useState(false);
  const [showHeld, setShowHeld] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [discard, setDiscard] = useState("");
  const [receipt, setReceipt] = useState("");
  const { held, ready: holdsReady } = useHeldOrders();
  const { registers } = useRegisters();
  const mutation = usePosMutation();
  const existing = asPos(orders.find((order) => order.id === draft.existing));
  const openRegister = registers.some(
    (register) => register.ownerUid === uid && register.branch === draft.branch && !register.closed,
  );
  const presentCategories = new Set(menu.map((dish) => dish.category));
  const categories = [...new Set([...menuCategories, ...presentCategories])].filter((entry) =>
    presentCategories.has(entry),
  );
  const matching = menu.filter(
    (dish) =>
      (!category || dish.category === category) &&
      (dish.name + " " + dish.description + " " + categoryLabel(dish.category))
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const tables = tableList(records, draft.branch);
  const active = orders.filter((order) => order.branch === draft.branch && occupies(order));
  const tableOpen = active.find((order) => order.table === draft.table);
  const today = restaurantDate(new Date());
  const pricingRecords = firebase
    ? records
    : { ...records, discounts: getRows(records, "discounts") };
  const discounts = activeDiscounts(pricingRecords, today);
  const bill = quote(pricingRecords, draft, today, subtotalFor(draft.items, menu), existing);
  const paid = existing ? paidAmount(existing.pos) : 0;
  const due = bill.total - paid;
  const totalItems =
    draft.items.reduce((sum, item) => sum + item.quantity, 0) +
    (existing?.lines.reduce((sum, item) => sum + item.quantity, 0) ?? 0);
  const existingUnavailable = Boolean(
    draft.existing && (!existing || existing.status === "Cancelled" || existing.pos.refund),
  );
  const canAdd =
    !draft.existing ||
    Boolean(
      existing &&
      existing.type === "Dine-in" &&
      ["Pending", "Preparing", "Ready"].includes(existing.status) &&
      !existing.pos.refund,
    );
  const missingDetails =
    !draft.branch ||
    (draft.type === "Dine-in" && !draft.table) ||
    (!existing &&
      draft.type === "Delivery" &&
      (!draft.customer.trim() || !draft.phone.trim() || !draft.address.trim()));
  const ready =
    !existingUnavailable &&
    !missingDetails &&
    (!draft.items.length || canAdd) &&
    (!tableOpen || Boolean(draft.existing));
  const targetReceipt = asPos(orders.find((order) => order.id === receipt));
  const root = "/" + session?.role.toLowerCase();

  function change(changes: Partial<Draft>) {
    update({ ...draft, ...changes }, holdId);
  }
  function updateItems(items: DraftItem[]) {
    change({ items });
  }
  function saveItem(item: DraftItem) {
    const duplicate = draft.items.find(
      (line) =>
        line.id !== item.id &&
        line.dishId === item.dishId &&
        line.size === item.size &&
        line.note === item.note,
    );
    if (duplicate && duplicate.quantity + item.quantity <= 99) {
      updateItems(
        draft.items
          .filter((line) => line.id !== item.id)
          .map((line) =>
            line.id === duplicate.id ? { ...line, quantity: line.quantity + item.quantity } : line,
          ),
      );
    } else if (draft.items.some((line) => line.id === item.id)) {
      updateItems(draft.items.map((line) => (line.id === item.id ? item : line)));
    } else if (draft.items.length < 30) {
      updateItems([...draft.items, item]);
    } else {
      tell("This cart has reached its 30-line limit.");
    }
    setEditing(undefined);
  }
  function add(dish: Dish) {
    if (dish.sizes.length === 1) {
      saveItem({
        id: crypto.randomUUID(),
        dishId: dish.id,
        size: dish.sizes[0].name,
        quantity: 1,
        note: "",
      });
    } else setEditing({ dish });
  }
  function clear() {
    if (requestedOrder) {
      setRequestedOrder(null);
      setLinkedDraft(undefined);
    } else update(fresh(draft.branch, draft.type), "");
    setConfirmClear(false);
    mutation.clearError();
  }
  async function hold() {
    const result = await mutation.submit({ kind: "hold", draft }, "Order held.");
    if (result) clear();
  }
  async function send(tenders: Tender[]) {
    const result = await mutation.submit(
      {
        kind: "submit",
        draft,
        expected: bill,
        revision: existing?.pos.revision ?? 0,
        tenders,
        ...(holdId ? { holdId } : {}),
      },
      tenders.length ? "Payment recorded." : "Order sent to the kitchen.",
    );
    if (result) {
      setReceipt(result.id);
      setCheckout(false);
      clear();
    }
  }
  function resume(order: PosOrder) {
    if (draft.items.length) {
      tell("Hold or clear the current cart before opening another order.");
      return;
    }
    update(draftForOrder(order), "");
  }
  if (requestedOrder && !selectedOrder && firebase)
    return (
      <p role="status" className="notice">
        Waiting for the selected order.{" "}
        <button className="btn quiet" onClick={() => setRequestedOrder(null)}>
          Return to terminal
        </button>
      </p>
    );

  return (
    <div className="pos-terminal">
      <header className="pos-toolbar">
        <label>
          Branch
          <select
            value={draft.branch}
            disabled={Boolean(draft.existing) || mutation.busy}
            onChange={(event) => change({ branch: event.target.value, table: "" })}
          >
            {!branches.includes(draft.branch) && (
              <option value={draft.branch}>{draft.branch || "Choose branch"}</option>
            )}
            {branches.map((branch) => (
              <option key={branch}>{branch}</option>
            ))}
          </select>
        </label>
        <div className="pos-toolbar-actions">
          {!waiter && (
            <a
              className="btn quiet"
              href={"#" + root + "/pos-register?branch=" + encodeURIComponent(draft.branch)}
            >
              <Icon name="card" />
              <span>{openRegister ? "Register open" : "Cash register"}</span>
            </a>
          )}
          <button className="btn quiet" onClick={() => setShowHeld(true)}>
            <Icon name="clock" /> Held orders{held.length ? ` (${held.length})` : ""}
          </button>
          <a className="btn quiet" href={"#" + root + "/pos-orders"}>
            <Icon name="bag" /> POS orders
          </a>
        </div>
      </header>
      <div className="pos-layout">
        <aside className="pos-categories card" aria-label="Menu filters">
          <h2>Menu</h2>
          <label className="pos-search">
            <Icon name="search" />
            <input
              aria-label="Search products"
              placeholder="Search dishes"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <nav aria-label="Food categories" className="pos-category-list">
            <button aria-pressed={!category} onClick={() => setCategory("")}>
              <Icon name="grid" /> All items
            </button>
            {categories.map((entry) => (
              <button
                key={entry}
                aria-pressed={entry === category}
                onClick={() => setCategory(entry)}
              >
                <Icon name={categoryIcons[entry] ?? "menu"} /> {categoryLabel(entry)}
              </button>
            ))}
          </nav>
          <h3>Order type</h3>
          <div className="pos-service-types">
            {(waiter ? types.slice(0, 1) : types).map((type) => (
              <button
                key={type}
                aria-pressed={type === draft.type}
                disabled={Boolean(draft.existing) || mutation.busy}
                onClick={() => change({ type, table: "", delivery: 0 })}
              >
                <Icon name={serviceIcons[type]} /> {type}
              </button>
            ))}
          </div>
        </aside>
        <section className="pos-menu" aria-label="Food products">
          <header>
            <div>
              <h2>{category ? categoryLabel(category) : "All menu items"}</h2>
              <p>
                {menuReady
                  ? `${matching.length} ${matching.length === 1 ? "item" : "items"}`
                  : "Loading menu…"}
              </p>
            </div>
            <button
              className="btn quiet pos-jump-button"
              onClick={() =>
                document.getElementById("pos-current-order")?.scrollIntoView({ behavior: "smooth" })
              }
            >
              <Icon name="bag" /> View cart
            </button>
          </header>
          {menuReady && matching.length === 0 ? (
            <Empty title="No menu items found" text="Try another category or search." />
          ) : (
            <div className="pos-products">
              {matching.map((dish) => {
                const prices = dish.sizes
                  .map((size) => dishPrice(dish, size.name))
                  .filter((price): price is number => price !== undefined);
                const available = dish.available && prices.length > 0;
                return (
                  <article className="pos-product card" key={dish.id}>
                    <div className="pos-product-image">
                      <img src={dish.image || "/foodsense-hero.png"} alt="" loading="lazy" />
                      <Badge>{available ? "Available" : "Unavailable"}</Badge>
                    </div>
                    <div className="pos-product-content">
                      <h3>{dish.name}</h3>
                      <p>
                        {dish.sizes.length > 1
                          ? `${dish.sizes.length} variations`
                          : dish.sizes[0]?.name}
                      </p>
                      <div className="pos-product-footer">
                        <strong>
                          {prices.length
                            ? (prices.length > 1 ? "From " : "") + currency(Math.min(...prices))
                            : "—"}
                        </strong>
                        <button
                          className="pos-add"
                          title={"Add " + dish.name}
                          aria-label={"Add " + dish.name}
                          disabled={!available || !canAdd || mutation.busy}
                          onClick={() => add(dish)}
                        >
                          <Icon name="plus" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
        <aside className="pos-cart card" id="pos-current-order" aria-label="Current order">
          <header>
            <div>
              <h2>Current order</h2>
              <p>{existing ? orderNumber(existing.id) : draft.type}</p>
            </div>
            <span className="pos-cart-count">{totalItems}</span>
          </header>
          {draft.type === "Dine-in" && !existing && (
            <label>
              Dining table
              <select
                value={draft.table}
                onChange={(event) => change({ table: event.target.value })}
              >
                <option value="">Select a table</option>
                {tables.map((table) => (
                  <option key={table.id} disabled={table.status === "Unavailable"} value={table.id}>
                    {table.id} ·{" "}
                    {active.some((order) => order.table === table.id) ? "Occupied" : table.status} ·{" "}
                    {table.seats} seats
                  </option>
                ))}
              </select>
            </label>
          )}
          {tableOpen && !draft.existing && (
            <div className="notice">
              {tableOpen.pos ? (
                <button className="btn quiet" onClick={() => resume(tableOpen as PosOrder)}>
                  Open table order
                </button>
              ) : (
                <span>This table already has an order in FoodSense Orders.</span>
              )}
            </div>
          )}
          {!existing && (
            <button className="btn quiet pos-details-button" onClick={() => setDetails(true)}>
              <Icon name={draft.type === "Delivery" ? "pin" : "users"} />{" "}
              {draft.customer ||
                (draft.type === "Delivery" ? "Delivery details" : "Customer & order notes")}
              <Icon name="chevron" size={14} />
            </button>
          )}
          {existing && (
            <p className="notice">
              {existing.table || existing.type} · {existing.status}
              {existing.billed && !existing.paid ? " · Bill requested" : ""}
            </p>
          )}
          {draft.existing && !canAdd && !existingUnavailable && (
            <p className="muted">Previously sent items are shown below.</p>
          )}
          <div className="pos-cart-lines">
            {!totalItems && (
              <div className="pos-cart-empty">
                <Icon name="bag" size={27} />
                <strong>Cart is empty</strong>
                <span>Add a dish from the menu.</span>
              </div>
            )}
            {existing?.lines.map((line) => (
              <article className="pos-cart-line" key={line.key}>
                <div>
                  <strong>{line.name}</strong>
                  <small>
                    {line.quantity} × {currency(paisa(line.price))} · {line.size}
                  </small>
                </div>
                <b>{currency(paisa(line.price) * line.quantity)}</b>
              </article>
            ))}
            {draft.items.map((item) => {
              const dish = menu.find((entry) => entry.id === item.dishId);
              const price = dishPrice(dish, item.size);
              return (
                <article className="pos-cart-line pos-draft-line" key={item.id}>
                  <div>
                    <strong>{dish?.name ?? "Unavailable item"}</strong>
                    <small>
                      {item.size} · {price ? currency(price) + " each" : "Unavailable"}
                    </small>
                    {item.note && <small>{item.note}</small>}
                  </div>
                  <button
                    className="pos-remove"
                    aria-label={"Remove " + (dish?.name ?? "item")}
                    onClick={() => updateItems(draft.items.filter((line) => line.id !== item.id))}
                  >
                    <Icon name="close" size={15} />
                  </button>
                  <div className="pos-quantity">
                    <button
                      aria-label={"Decrease " + (dish?.name ?? "item")}
                      disabled={item.quantity <= 1}
                      onClick={() =>
                        updateItems(
                          draft.items.map((line) =>
                            line.id === item.id ? { ...line, quantity: line.quantity - 1 } : line,
                          ),
                        )
                      }
                    >
                      −
                    </button>
                    <span>{item.quantity}</span>
                    <button
                      aria-label={"Increase " + (dish?.name ?? "item")}
                      disabled={item.quantity >= 99}
                      onClick={() =>
                        updateItems(
                          draft.items.map((line) =>
                            line.id === item.id ? { ...line, quantity: line.quantity + 1 } : line,
                          ),
                        )
                      }
                    >
                      +
                    </button>
                  </div>
                  {dish && (
                    <button className="pos-edit" onClick={() => setEditing({ dish, item })}>
                      Edit
                    </button>
                  )}
                  <b>{price ? currency(price * item.quantity) : "—"}</b>
                </article>
              );
            })}
          </div>
          {(discounts.length > 0 || draft.discountId) && (!existing || draft.items.length > 0) && (
            <label>
              Discount
              <select
                value={draft.discountId}
                onChange={(event) => change({ discountId: event.target.value })}
              >
                <option value="">No discount</option>
                {discounts.map((discount) => (
                  <option key={discount.id} value={discount.id}>
                    {discount.Name} ({discount.Percent}%)
                  </option>
                ))}
                {draft.discountId && !discounts.some((entry) => entry.id === draft.discountId) && (
                  <option value={draft.discountId}>Discount expired</option>
                )}
              </select>
            </label>
          )}
          <BillDetails bill={bill} paid={paid || undefined} />
          <PosErrorMessage
            error={existingUnavailable ? "This order is unavailable or closed." : mutation.error}
          />
          <div className="pos-checkout-actions">
            {!waiter && (
              <button
                className="btn solid"
                disabled={!ready || due <= 0 || mutation.busy || !totalItems}
                onClick={() => {
                  mutation.clearError();
                  setCheckout(true);
                }}
              >
                <Icon name="card" /> Checkout <span>{currency(Math.max(0, due))}</span>
              </button>
            )}
            <button
              className={`btn ${waiter ? "solid" : "quiet"}`}
              disabled={!ready || !draft.items.length || mutation.busy}
              onClick={() => void send([])}
            >
              <Icon name="chef" /> {mutation.busy && !checkout ? "Saving…" : "Send to kitchen"}
            </button>
            {waiter && existing && !existing.billed && (
              <button
                className="btn quiet"
                disabled={mutation.busy}
                onClick={() =>
                  void mutation.submit({ kind: "requestBill", id: existing.id }, "Bill requested.")
                }
              >
                Request bill
              </button>
            )}
          </div>
          <div className="pos-cart-actions">
            <button
              className="btn quiet"
              disabled={!draft.items.length || mutation.busy}
              onClick={() => void hold()}
            >
              <Icon name="clock" /> Hold
            </button>
            <button
              className="btn quiet"
              disabled={(!draft.items.length && !draft.existing) || mutation.busy}
              onClick={() => setConfirmClear(true)}
            >
              Clear cart
            </button>
          </div>
          {!ready && missingDetails && draft.items.length > 0 && (
            <p className="muted">
              {!draft.branch
                ? "Choose a branch."
                : draft.type === "Dine-in"
                  ? "Select a dining table to send this order."
                  : "Enter delivery details to continue."}
            </p>
          )}
        </aside>
      </div>
      {editing && (
        <VariationDialog {...editing} close={() => setEditing(undefined)} save={saveItem} />
      )}
      {details && (
        <DetailsDialog
          draft={draft}
          close={() => setDetails(false)}
          save={(changes) => {
            change(changes);
            setDetails(false);
          }}
        />
      )}
      {checkout && (
        <Checkout
          draft={draft}
          order={existing}
          bill={bill}
          register={openRegister}
          busy={mutation.busy}
          error={mutation.error}
          close={() => {
            if (!mutation.busy) {
              setCheckout(false);
              mutation.clearError();
            }
          }}
          send={send}
        />
      )}
      {showHeld && (
        <Modal title="Held orders" close={() => setShowHeld(false)}>
          <div className="stack">
            {!holdsReady && <p role="status">Loading held orders…</p>}
            {holdsReady && !held.length && (
              <Empty title="No held orders" text="Hold a cart to resume it later." />
            )}
            {held.map((entry) => (
              <div className="pos-held-row" key={entry.id}>
                <div>
                  <strong>{entry.draft.customer || entry.draft.type}</strong>
                  <small>
                    {entry.draft.branch} · {entry.draft.table || entry.draft.type} ·{" "}
                    {entry.draft.items.length} lines · {localTime(entry.saved)}
                  </small>
                </div>
                {discard === entry.id ? (
                  <button
                    className="btn quiet"
                    disabled={mutation.busy}
                    onClick={async () => {
                      const result = await mutation.submit(
                        { kind: "discard", id: entry.id },
                        "Held order discarded.",
                      );
                      if (result) {
                        if (holdId === entry.id) clear();
                        setDiscard("");
                      }
                    }}
                  >
                    Confirm discard
                  </button>
                ) : (
                  <>
                    <button
                      className="btn quiet"
                      disabled={mutation.busy}
                      onClick={() => setDiscard(entry.id)}
                    >
                      Discard
                    </button>
                    <button
                      className="btn solid"
                      disabled={mutation.busy}
                      onClick={() => {
                        if (draft.items.length && draft.id !== entry.draft.id) {
                          tell("Hold or clear the current cart before resuming another order.");
                          return;
                        }
                        setRequestedOrder(null);
                        setLinkedDraft(undefined);
                        saveDraft({ draft: entry.draft, holdId: entry.id });
                        setShowHeld(false);
                      }}
                    >
                      Resume
                    </button>
                  </>
                )}
              </div>
            ))}
            <PosErrorMessage error={mutation.error} />
          </div>
        </Modal>
      )}
      {confirmClear && (
        <Modal title="Clear current cart?" close={() => setConfirmClear(false)}>
          <p>Items already sent to the kitchen will stay on the order.</p>
          <div className="row-buttons">
            <button className="btn quiet" onClick={() => setConfirmClear(false)}>
              Keep cart
            </button>
            <button className="btn solid" onClick={clear}>
              Clear cart
            </button>
          </div>
        </Modal>
      )}
      {targetReceipt && <PosReceipt order={targetReceipt} close={() => setReceipt("")} />}
      {receipt && !targetReceipt && (
        <p className="notice" role="status">
          Receiving the saved order…
        </p>
      )}
    </div>
  );
}

function VariationDialog({
  dish,
  item,
  close,
  save,
}: {
  dish: Dish;
  item?: DraftItem;
  close: () => void;
  save: (item: DraftItem) => void;
}) {
  const [size, setSize] = useState(item?.size ?? dish.sizes[0]?.name ?? "");
  return (
    <Modal title={dish.name} close={close}>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          save({
            id: item?.id ?? crypto.randomUUID(),
            dishId: dish.id,
            size,
            quantity: item?.quantity ?? 1,
            note: String(form.get("note")).trim(),
          });
        }}
      >
        <label>
          Variation
          <select value={size} required onChange={(event) => setSize(event.target.value)}>
            {!dish.sizes.some((variant) => variant.name === size) && (
              <option value={size}>{size} · unavailable</option>
            )}
            {dish.sizes.map((variant) => (
              <option key={variant.name} value={variant.name}>
                {variant.name} · {currency(paisa(variant.price))}
              </option>
            ))}
          </select>
        </label>
        <label>
          Kitchen instructions
          <textarea
            name="note"
            maxLength={240}
            defaultValue={item?.note}
            placeholder="E.g. no onions"
          />
        </label>
        <button className="btn solid" disabled={!dish.available || !dishPrice(dish, size)}>
          {item ? "Save changes" : "Add to order"}
        </button>
      </form>
    </Modal>
  );
}

function DetailsDialog({
  draft,
  close,
  save,
}: {
  draft: Draft;
  close: () => void;
  save: (changes: Partial<Draft>) => void;
}) {
  const delivery = draft.type === "Delivery";
  return (
    <Modal title={delivery ? "Delivery details" : "Customer & order notes"} close={close}>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          const get = (key: string) => String(fields.get(key) ?? "").trim();
          save({
            customer: get("customer"),
            phone: get("phone"),
            pickup: get("pickup"),
            address: get("address"),
            delivery: delivery ? paisa(Number(get("delivery"))) : 0,
            note: get("note"),
          });
        }}
      >
        <label>
          Customer name
          <input
            name="customer"
            maxLength={150}
            required={delivery}
            defaultValue={draft.customer}
          />
        </label>
        <label>
          Phone number
          <input
            name="phone"
            type="tel"
            maxLength={40}
            required={delivery}
            defaultValue={draft.phone}
          />
        </label>
        {draft.type === "Takeaway" && (
          <label>
            Pickup information
            <input
              name="pickup"
              maxLength={120}
              defaultValue={draft.pickup}
              placeholder="Pickup time or instructions"
            />
          </label>
        )}
        {delivery && (
          <>
            <label>
              Delivery address
              <textarea name="address" maxLength={600} required defaultValue={draft.address} />
            </label>
            <label>
              Delivery charge (Rs.)
              <input
                name="delivery"
                type="number"
                step=".01"
                min="0"
                max="1000000"
                required
                defaultValue={draft.delivery / 100}
              />
            </label>
          </>
        )}
        <label>
          {delivery ? "Delivery instructions" : "Order instructions"}
          <textarea name="note" maxLength={240} defaultValue={draft.note} />
        </label>
        <button className="btn solid">Save details</button>
      </form>
    </Modal>
  );
}

type TenderField = {
  id: string;
  method: Method;
  amount: string;
  received: string;
  reference: string;
};
function tenderField(due: number): TenderField {
  return {
    id: crypto.randomUUID(),
    method: "Cash",
    amount: due ? (due / 100).toFixed(2) : "",
    received: "",
    reference: "",
  };
}
function Checkout({
  draft,
  order,
  bill,
  register,
  busy,
  error,
  close,
  send,
}: {
  draft: Draft;
  order?: PosOrder;
  bill: Bill;
  register: boolean;
  busy: boolean;
  error: string;
  close: () => void;
  send: (tenders: Tender[]) => Promise<void>;
}) {
  const paid = order ? paidAmount(order.pos) : 0;
  const due = bill.total - paid;
  const [fields, setFields] = useState(() => [tenderField(due)]);
  const [confirmed, setConfirmed] = useState(false);
  const [partial, setPartial] = useState(false);
  const tenders = fields.map((field) => ({
    method: field.method,
    amount: paisa(Number(field.amount)),
    received: paisa(Number(field.received)),
    reference: field.reference.trim(),
  }));
  const captured = tenders.reduce((sum, payment) => sum + payment.amount, 0);
  const cashDue = tenders.some((tender) => tender.method === "Cash");
  const valid = tenders.every(
    (payment) =>
      payment.amount > 0 &&
      (payment.method === "Cash"
        ? payment.received >= payment.amount
        : payment.reference.length >= (payment.method === "Card" ? 6 : 2)),
  );
  function update(id: string, changes: Partial<TenderField>) {
    setFields(fields.map((field) => (field.id === id ? { ...field, ...changes } : field)));
    setConfirmed(false);
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      confirmed &&
      valid &&
      captured <= due &&
      (partial || captured === due) &&
      (!cashDue || register)
    )
      void send(tenders);
  }
  return (
    <Modal title="Checkout" close={close} wide>
      <form className="pos-checkout-form" onSubmit={submit}>
        <div className="pos-checkout-summary">
          <h3>{orderNumber(order?.id ?? "POS-" + draft.id)}</h3>
          <p>
            {draft.branch} · {draft.type}
            {draft.table && " · " + draft.table}
          </p>
          <strong>{draft.customer || "Walk-in customer"}</strong>
          {draft.phone && <p>{draft.phone}</p>}
          {draft.address && <p>{draft.address}</p>}
          {draft.pickup && <p>Pickup {draft.pickup}</p>}
          <BillDetails bill={bill} paid={paid} />
        </div>
        <div className="stack">
          <h3>Record payment</h3>
          {fields.map((field, index) => {
            const change =
              field.method === "Cash"
                ? Math.max(0, tenders[index].received - tenders[index].amount)
                : 0;
            return (
              <fieldset className="pos-tender" key={field.id} disabled={busy}>
                <legend>{fields.length > 1 ? `Payment ${index + 1}` : "Payment method"}</legend>
                <label>
                  Method
                  <select
                    value={field.method}
                    onChange={(event) => update(field.id, { method: event.target.value as Method })}
                  >
                    {methods.map((method) => (
                      <option key={method}>{method}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Payment amount (Rs.)
                  <input
                    type="number"
                    min=".01"
                    step=".01"
                    required
                    value={field.amount}
                    onChange={(event) => update(field.id, { amount: event.target.value })}
                  />
                </label>
                {field.method === "Cash" ? (
                  <>
                    <label>
                      Cash received (Rs.)
                      <input
                        type="number"
                        min={field.amount || ".01"}
                        step=".01"
                        required
                        value={field.received}
                        onChange={(event) => update(field.id, { received: event.target.value })}
                      />
                    </label>
                    <div className="row-between">
                      <span>Change</span>
                      <strong>{currency(change)}</strong>
                    </div>
                  </>
                ) : (
                  <label>
                    Transaction reference
                    <input
                      value={field.reference}
                      minLength={field.method === "Card" ? 6 : 2}
                      maxLength={80}
                      required
                      onChange={(event) => update(field.id, { reference: event.target.value })}
                      placeholder="Reference from the confirmed payment"
                    />
                  </label>
                )}
                {fields.length > 1 && (
                  <button
                    type="button"
                    className="btn quiet"
                    onClick={() => {
                      setFields(fields.filter((entry) => entry.id !== field.id));
                      setConfirmed(false);
                    }}
                  >
                    Remove payment
                  </button>
                )}
              </fieldset>
            );
          })}
          <button
            type="button"
            className="btn quiet"
            disabled={busy || fields.length >= 8}
            onClick={() => {
              setFields([...fields, tenderField(Math.max(0, due - captured))]);
              setConfirmed(false);
            }}
          >
            <Icon name="plus" /> Add split payment
          </button>
          {cashDue && !register && (
            <p className="notice">Open your branch register before recording cash.</p>
          )}
          {captured > due && (
            <PosErrorMessage error="The payment amount exceeds the balance due." />
          )}
          <label className="check-field">
            <input
              type="checkbox"
              checked={partial}
              disabled={busy}
              onChange={(event) => setPartial(event.target.checked)}
            />{" "}
            Allow partial payment
          </label>
          {partial && captured < due && (
            <div className="row-between">
              <span>Remaining after payment</span>
              <strong>{currency(due - captured)}</strong>
            </div>
          )}
          <label className="check-field">
            <input
              type="checkbox"
              checked={confirmed}
              required
              disabled={busy}
              onChange={(event) => setConfirmed(event.target.checked)}
            />{" "}
            I received or verified these payments.
          </label>
          <PosErrorMessage error={error} />
          <button
            className="btn solid"
            disabled={
              busy ||
              !confirmed ||
              !valid ||
              captured > due ||
              (!partial && captured !== due) ||
              (cashDue && !register)
            }
          >
            {busy ? "Recording payment…" : "Confirm payment"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
