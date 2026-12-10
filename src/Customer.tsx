import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  branches,
  categories,
  categoryLabel,
  configuredTables,
  localTime,
  matchesMenuCategory,
  money,
  paymentMethods,
  progress,
  reservationNeeds,
  reservationOccasions,
  reservationStatuses,
  today,
  totals,
} from "./data";
import type { Dish, Line, Order, OrderType, Reservation, Status } from "./data";
import { useApp } from "./store";
import { firebaseMessage, firebaseVerifyEmail } from "./firebase";
import { categoryIcons, DishCard, PublicPage, PublicHeader } from "./Public";
import { Badge, Empty, Icon, Logo, Modal } from "./ui";
import type { IconName } from "./ui";

export function Catalog({ favoritesOnly = false }: { favoritesOnly?: boolean }) {
  const { menu, table, cart, favorites } = useApp();
  const usedCategories = [...new Set([...categories, ...menu.map((d) => d.category)])];
  const [category, setCategory] = useState("All dishes");
  const [query, setQuery] = useState("");
  const [max, setMax] = useState("");
  const [availability, setAvailability] = useState("All");
  const results = menu.filter(
    (d) =>
      (!favoritesOnly || favorites.includes(d.id)) &&
      (category === "All dishes" || matchesMenuCategory(category, d.category)) &&
      [d.name, d.description, d.category, categoryLabel(d.category)].some((v) =>
        v.toLowerCase().includes(query.trim().toLowerCase()),
      ) &&
      (!max || d.sizes.some((s) => s.price <= Number(max))) &&
      (availability === "All" || d.available === (availability === "Available")),
  );
  return (
    <>
      {table && (
        <div className="notice">
          <Icon name="qr" /> Ordering for table {table} <a href="#/qr">Change table</a>
        </div>
      )}
      <div className="catalog-controls">
        <label className="search-box">
          <Icon name="search" />
          <input
            aria-label="Search dishes"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search dishes..."
          />
        </label>
        <label className="sr-only" htmlFor="price-range">
          Maximum price
        </label>
        <select id="price-range" value={max} onChange={(e) => setMax(e.target.value)}>
          <option value="">All prices</option>
          <option value="1000">Up to Rs. 1,000</option>
          <option value="1500">Up to Rs. 1,500</option>
          <option value="2500">Up to Rs. 2,500</option>
        </select>
        <label className="sr-only" htmlFor="availability">
          Availability
        </label>
        <select
          id="availability"
          value={availability}
          onChange={(e) => setAvailability(e.target.value)}
        >
          <option>All</option>
          <option>Available</option>
          <option>Unavailable</option>
        </select>
      </div>
      <div className="category-row">
        {["All dishes", ...usedCategories.filter((c) => menu.some((d) => matchesMenuCategory(c, d.category)))].map(
          (c) => (
            <button
              key={c}
              className={category === c ? "active" : ""}
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
            >
              <Icon name={categoryIcons[c] || "grid"} size={17} />
              {categoryLabel(c)}
            </button>
          ),
        )}
      </div>
      <p className="result-count" aria-live="polite">
        {results.length} {results.length === 1 ? "dish" : "dishes"}
      </p>
      {results.length ? (
        <div className="dish-grid">
          {results.map((d) => (
            <DishCard key={d.id} dish={d} />
          ))}
        </div>
      ) : (
        <Empty
          title={favoritesOnly ? "No saved dishes here" : "No dishes found"}
          text="Try another search or category."
        />
      )}
      {cart.length > 0 && (
        <a className="btn solid sticky-cart" href="#/cart">
          <Icon name="bag" /> View Cart · {cart.reduce((sum, line) => sum + line.quantity, 0)} items
        </a>
      )}
    </>
  );
}

export function Quantity({
  value,
  update,
  min = 1,
  max = 20,
}: {
  value: number;
  update: (n: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <div className="quantity">
      <button
        type="button"
        aria-label="Decrease quantity"
        disabled={value <= min}
        onClick={() => update(value - 1)}
      >
        −
      </button>
      <output aria-label="Quantity">{value}</output>
      <button
        type="button"
        aria-label="Increase quantity"
        disabled={value >= max}
        onClick={() => update(value + 1)}
      >
        +
      </button>
    </div>
  );
}

export function DishDetails({ dish }: { dish: Dish }) {
  const { cart, setCart, tell, go, orders, reviews } = useApp();
  const dishReviews = reviews.filter((review) =>
    orders.some(
      (order) => order.id === review.order && order.lines.some((line) => line.dishId === dish.id),
    ),
  );
  const [size, setSize] = useState(dish.sizes[0].name);
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const selected = dish.sizes.find((s) => s.name === size) ?? dish.sizes[0];
  function add() {
    const key = JSON.stringify([dish.id, selected.name, note.trim()]);
    const match = cart.find((line) => line.key === key);
    if ((match?.quantity ?? 0) + quantity > 20) {
      tell("A cart line can have up to 20 servings.");
      return;
    }
    const line: Line = {
      key,
      dishId: dish.id,
      name: dish.name,
      image: dish.image,
      size: selected.name,
      quantity,
      price: selected.price,
      note: note.trim(),
    };
    setCart(
      match
        ? cart.map((item) =>
            item.key === key ? { ...item, quantity: item.quantity + quantity } : item,
          )
        : [...cart, line],
    );
    tell(dish.name + " added to your cart.");
    go("/cart");
  }
  return (
    <PublicPage title={dish.name} description={categoryLabel(dish.category)}>
      <div className="dish-detail">
        <img src={dish.image} alt={dish.name} />
        <div className="card panel stack">
          <div className="review-stars">
            <Icon name="star" size={16} /> {dish.rating.toFixed(1)}
          </div>
          <p>{dish.description}</p>
          <label>
            Serving size
            <select value={size} onChange={(e) => setSize(e.target.value)}>
              {dish.sizes.map((s) => (
                <option value={s.name} key={s.name}>
                  {s.name} · {money(s.price)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Special instructions
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={180}
              placeholder="Allergies or other requests"
            />
          </label>
          <div className="row-between">
            <Quantity value={quantity} update={setQuantity} />
            <strong>{money(selected.price * quantity)}</strong>
          </div>
          <button className="btn solid" disabled={!dish.available} onClick={add}>
            <Icon name="bag" /> {dish.available ? "Add to Cart" : "Unavailable"}
          </button>
          <a className="back-link" href="#/menu">
            ← Back to Menu
          </a>
        </div>
      </div>
      {dishReviews.length > 0 && (
        <section className="card panel reservations-list">
          <h2>Customer reviews</h2>
          {dishReviews.map((review) => (
            <div className="list-row" key={review.id}>
              <div>
                <strong>
                  {review.name} · {review.rating}/5
                </strong>
                <p>{review.text}</p>
              </div>
            </div>
          ))}
        </section>
      )}
    </PublicPage>
  );
}

function Summary({
  lines,
  discount = 0,
  tax = 0.1,
  children,
}: {
  lines: Line[];
  discount?: number;
  tax?: number;
  children?: ReactNode;
}) {
  const sum = totals(lines, discount, tax);
  return (
    <aside className="card panel summary">
      <h2>Order summary</h2>
      <dl>
        <div>
          <dt>Subtotal</dt>
          <dd>{money(sum.subtotal)}</dd>
        </div>
        {discount > 0 && (
          <div>
            <dt>Discount</dt>
            <dd>−{money(sum.saving)}</dd>
          </div>
        )}
        <div>
          <dt>Tax ({Math.round(tax * 100)}%)</dt>
          <dd>{money(sum.taxAmount)}</dd>
        </div>
        <div className="summary-total">
          <dt>Total</dt>
          <dd>{money(sum.total)}</dd>
        </div>
      </dl>
      {children}
    </aside>
  );
}

const builtInCoupons = [{ id: "C-01", Code: "WELCOME10", Discount: "10", Status: "Active" }];
export function usePricing() {
  const { records } = useApp();
  const coupons = records.coupons ?? builtInCoupons;
  const taxRow = records.taxes?.find((row) => row.Status === "Active");
  const tax = taxRow ? Number(taxRow.Rate) / 100 : 0.1;
  function discountFor(code: string) {
    const row = coupons.find(
      (row) => row.Code?.toUpperCase() === code.toUpperCase() && row.Status === "Active",
    );
    const value = Number(row?.Discount) / 100;
    return value > 0 && value <= 1 ? value : 0;
  }
  return { tax: Number.isFinite(tax) && tax >= 0 && tax <= 1 ? tax : 0.1, discountFor };
}

export function CartPage({ checkout = false }: { checkout?: boolean }) {
  const { cart, setCart, table, account, orders, setOrders, menu, records, go, tell, firebase } =
    useApp();
  const tables = configuredTables(records["table-records"]).filter(
    (t) => t.status !== "Unavailable",
  );
  const [coupon, setCoupon] = useState(() => sessionStorage.getItem("foodsense-coupon") ?? "");
  const [applied, setApplied] = useState(coupon);
  const [error, setError] = useState("");
  const [type, setType] = useState<OrderType>(table ? "Dine-in" : "Takeaway");
  const { tax, discountFor } = usePricing();
  const discount = discountFor(applied);
  const [submitting, setSubmitting] = useState(false);
  const inspectedCart = cart.map((line) => {
    const dish = menu.find((entry) => entry.id === line.dishId);
    const serving = dish?.sizes.find((size) => size.name === line.size);
    if (!dish?.available || !serving) return { line, available: false, priceChanged: false };
    return {
      line: { ...line, name: dish.name, image: dish.image, price: serving.price },
      available: true,
      priceChanged: serving.price !== line.price,
    };
  });
  const orderLines = inspectedCart.filter((entry) => entry.available).map((entry) => entry.line);
  const cartHasUnavailableItems = orderLines.length !== cart.length;
  const pricesChanged = inspectedCart.some((entry) => entry.priceChanged);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const f = new FormData(event.currentTarget);
    if (firebase && cart.length > 10) {
      setError("An order can include up to 10 different cart entries.");
      return;
    }
    if (!orderLines.length || cartHasUnavailableItems) {
      setError("Remove any unavailable items or servings from your cart to continue.");
      return;
    }
    const customer = String(f.get("name")).trim();
    if (!customer) {
      setError("Enter your name.");
      return;
    }
    const id =
      "FS-" +
      (firebase
        ? crypto.randomUUID().slice(0, 12).toUpperCase()
        : Math.max(2050, ...orders.map((o) => Number(o.id.slice(3)))) + 1);
    const created = new Date().toISOString();
    const email = account?.email ?? String(f.get("email")).trim().toLowerCase();
    const selectedTable = type === "Dine-in" ? table || String(f.get("table")) : "";
    if (type === "Dine-in" && !tables.some((t) => t.id === selectedTable)) {
      setError("Select a valid table.");
      return;
    }
    const address = type === "Delivery" ? String(f.get("address")).trim() : "";
    if (type === "Delivery" && !address) {
      setError("Enter the delivery address.");
      return;
    }
    const payment = String(f.get("payment"));
    const order: Order = {
      id,
      customer,
      email,
      table: selectedTable,
      type,
      created,
      lines: firebase
        ? orderLines.map((line) =>
            line.image.startsWith("data:") ? { ...line, image: "/foodsense-hero.png" } : line,
          )
        : orderLines,
      status: "Pending",
      history: [{ status: "Pending", at: created }],
      payment,
      paid: !firebase && payment !== paymentMethods[0],
      billed: false,
      note: String(f.get("note")).trim(),
      address,
      discount,
      tax,
      coupon: discount ? applied : "",
      branch: branches[0],
    };
    setSubmitting(true);
    const saved = await setOrders([order, ...orders]);
    setSubmitting(false);
    if (saved === false) {
      setError("Your order could not be saved. Your cart is still here.");
      return;
    }
    const receipts = JSON.parse(sessionStorage.getItem("foodsense-receipts") ?? "[]") as string[];
    sessionStorage.setItem("foodsense-receipts", JSON.stringify([...receipts, id]));
    setCart([]);
    sessionStorage.removeItem("foodsense-coupon");
    tell("Your order was placed.");
    go("/order/" + id);
  }
  return (
    <PublicPage
      title={checkout ? "Checkout" : "My cart"}
      description={table ? "Dine-in · Table " + table : undefined}
    >
      {!cart.length ? (
        <>
          <Empty
            title="Your cart is empty"
            text="Browse the menu and add a dish to start an order."
          />
          <a className="btn solid" href="#/menu">
            Browse Menu
          </a>
        </>
      ) : (
        <div className="checkout-layout">
          {checkout ? (
            <form id="checkout-form" className="card panel stack" onSubmit={submit}>
              <h2>Order details</h2>
              <div className="field-grid">
                <label>
                  Name
                  <input name="name" required defaultValue={account?.name} autoComplete="name" />
                </label>
                <label>
                  Email
                  <input
                    name="email"
                    type="email"
                    required
                    defaultValue={account?.email}
                    readOnly={!!account}
                    autoComplete="email"
                  />
                </label>
                <label>
                  Order type
                  <select
                    value={type}
                    disabled={!!table}
                    onChange={(e) => setType(e.target.value as OrderType)}
                  >
                    <option>Dine-in</option>
                    <option>Takeaway</option>
                    <option>Delivery</option>
                  </select>
                </label>
                {type === "Dine-in" && (
                  <label>
                    Table
                    <select name="table" required defaultValue={table || ""} disabled={!!table}>
                      <option value="">Choose a table</option>
                      {tables.map((t) => (
                        <option key={t.id}>{t.id}</option>
                      ))}
                    </select>
                  </label>
                )}
                <label>
                  Payment method
                  <select name="payment">
                    {paymentMethods.map((method) => (
                      <option key={method}>{method}</option>
                    ))}
                  </select>
                </label>
              </div>
              {type === "Delivery" && (
                <label>
                  Delivery address
                  <textarea name="address" required autoComplete="street-address" />
                </label>
              )}
              <label>
                Order instructions
                <textarea name="note" maxLength={240} placeholder="Optional" />
              </label>
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
            </form>
          ) : (
            <section className="card panel cart-lines">
              {inspectedCart.map(({ line, available }) => (
                <article key={line.key} className="cart-line">
                  <img src={line.image} alt="" />
                  <div>
                    <h3>{line.name}</h3>
                    <p>
                      {line.size} · {money(line.price)}
                    </p>
                    {line.note && <small>{line.note}</small>}
                    {!available && <small className="form-error">This serving is unavailable.</small>}
                  </div>
                  <Quantity
                    value={line.quantity}
                    update={(n) =>
                      setCart(cart.map((l) => (l.key === line.key ? { ...l, quantity: n } : l)))
                    }
                  />
                  <button
                    className="icon-btn remove-line"
                    aria-label={"Remove " + line.name}
                    onClick={() => setCart(cart.filter((l) => l.key !== line.key))}
                  >
                    <Icon name="close" size={16} />
                  </button>
                </article>
              ))}
              <a className="back-link" href="#/menu">
                ← Continue ordering
              </a>
            </section>
          )}
          <Summary lines={orderLines} discount={discount} tax={tax}>
            {pricesChanged && <p role="status">Your cart shows the latest menu prices.</p>}
            {cartHasUnavailableItems && (
              <p className="form-error" role="alert">
                Remove any unavailable items or servings from your cart to continue.
              </p>
            )}
            {checkout ? (
              <>
                <button
                  className="btn solid"
                  type="submit"
                  form="checkout-form"
                  disabled={submitting || cartHasUnavailableItems}
                >
                  Confirm Order <Icon name="check" size={17} />
                </button>
                <a className="back-link" href="#/cart">
                  ← Back to Cart
                </a>
              </>
            ) : (
              <>
                <form
                  className="coupon-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const code = coupon.trim().toUpperCase();
                    if (code && !discountFor(code)) {
                      setError("This coupon is invalid or inactive.");
                      return;
                    }
                    setApplied(code);
                    sessionStorage.setItem("foodsense-coupon", code);
                    setError("");
                    if (code) tell("Coupon applied.");
                  }}
                >
                  <label>
                    Discount code
                    <input
                      value={coupon}
                      onChange={(e) => setCoupon(e.target.value)}
                      placeholder="WELCOME10"
                    />
                  </label>
                  <button className="btn quiet" type="submit">
                    Apply
                  </button>
                </form>
                {error && (
                  <p className="form-error" role="alert">
                    {error}
                  </p>
                )}
                <a className="btn solid" href="#/checkout">
                  Proceed to Checkout <Icon name="arrow" size={17} />
                </a>
              </>
            )}
          </Summary>
        </div>
      )}
    </PublicPage>
  );
}

export function OrderTimeline({ order }: { order: Order }) {
  const steps: readonly Status[] = order.status === "Cancelled" ? ["Pending", "Cancelled"]
    : order.pos ? ["Pending", "Preparing", "Ready", "Completed"] : progress;
  const current = steps.indexOf(order.status);
  return (
    <ol className="timeline">
      {steps.map((status, i) => {
        const step = order.history.find((h) => h.status === status);
        return (
          <li className={step || i <= current ? "reached" : ""} key={status}>
            <span>
              <Icon name="check" size={14} />
            </span>
            <div>
              <strong>{status}</strong>
              {step && <small>{localTime(step.at)}</small>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function Invoice({ order }: { order: Order }) {
  const sum = totals(order.lines, order.discount, order.tax);
  return (
    <>
      <div className="print-actions">
        <button className="btn quiet" onClick={() => window.print()}>
          <Icon name="print" /> Print Invoice
        </button>
      </div>
      <article className="card panel invoice print-target">
        <header className="row-between">
          <div>
            <Logo />
            <p>
              FoodSense · {order.branch}
              <br />
              +92 42 3575 5321
            </p>
          </div>
          <div>
            <h2>Invoice</h2>
            <strong>{order.id.replace("FS", "INV")}</strong>
            <p>{localTime(order.created)}</p>
            <Badge>{order.paid ? "Paid" : "Unpaid"}</Badge>
          </div>
        </header>
        <section className="invoice-meta">
          <div>
            <small>Bill to</small>
            <strong>{order.customer}</strong>
            <span>{order.email}</span>
          </div>
          <div>
            <small>Order</small>
            <strong>{order.id}</strong>
            <span>{order.table || order.type}</span>
          </div>
          <div>
            <small>Payment method</small>
            <strong>{order.payment}</strong>
          </div>
        </section>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th>Qty</th>
                <th>Unit price</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {order.lines.map((line) => (
                <tr key={line.key}>
                  <td>
                    {line.name} · {line.size}
                  </td>
                  <td>{line.quantity}</td>
                  <td>{money(line.price)}</td>
                  <td>{money(line.quantity * line.price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <dl className="invoice-total">
          <div>
            <dt>Subtotal</dt>
            <dd>{money(sum.subtotal)}</dd>
          </div>
          <div>
            <dt>Discount</dt>
            <dd>{money(sum.saving)}</dd>
          </div>
          <div>
            <dt>Tax ({Math.round(order.tax * 100)}%)</dt>
            <dd>{money(sum.taxAmount)}</dd>
          </div>
          <div>
            <dt>Grand total</dt>
            <dd>{money(sum.total)}</dd>
          </div>
        </dl>
        <p className="invoice-thanks">Thank you for dining with FoodSense.</p>
      </article>
    </>
  );
}

export function hasReceipt(id: string) {
  try {
    return (JSON.parse(sessionStorage.getItem("foodsense-receipts") ?? "[]") as string[]).includes(
      id,
    );
  } catch {
    return false;
  }
}

export function OrderPage({ id, invoice = false }: { id: string; invoice?: boolean }) {
  const { orders, account, reviews, setReviews, tell } = useApp();
  const [review, setReview] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [savingReview, setSavingReview] = useState(false);
  const order = orders.find((o) => o.id === id && (hasReceipt(o.id) || account?.email === o.email));
  if (!order)
    return (
      <PublicPage title="Order unavailable">
        <Empty
          title="We couldn’t find this order"
          text="Sign in with the account used to place it or return to the menu."
        />
        <a className="btn solid" href="#/login">
          Log in
        </a>
      </PublicPage>
    );
  if (invoice && order.billed)
    return (
      <PublicPage title="Invoice" description={order.id}>
        <Invoice order={order} />
      </PublicPage>
    );
  return (
    <PublicPage
      title={"Order " + order.id}
      description={order.table ? "Table " + order.table : order.type}
    >
      <div className="checkout-layout">
        <section className="card panel">
          <div className="row-between">
            <h2>Order tracking</h2>
            <Badge>{order.status}</Badge>
          </div>
          <p className="muted">
            {["Pending", "Confirmed", "Preparing"].includes(order.status)
              ? "Estimated preparation time: 20–30 minutes."
              : "Placed " + localTime(order.created)}
          </p>
          <OrderTimeline order={order} />
        </section>
        <Summary lines={order.lines} discount={order.discount} tax={order.tax}>
          <Badge>{order.paid ? "Paid" : "Unpaid"}</Badge>
          <ul className="receipt-items">
            {order.lines.map((l) => (
              <li key={l.key}>
                {l.quantity} × {l.name} <small>{l.size}</small>
              </li>
            ))}
          </ul>
          {order.billed && (
            <a className="btn quiet" href={"#/invoice/" + id}>
              View Invoice <Icon name="arrow" />
            </a>
          )}
          {order.status === "Completed" && !reviews.some((r) => r.order === id) && (
            <button className="btn solid" onClick={() => {
              setReviewError("");
              setReview(true);
            }}>
              Leave a Review
            </button>
          )}
        </Summary>
      </div>
      {review && (
        <Modal title="Review your order" close={() => setReview(false)}>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (savingReview) return;
              const data = new FormData(e.currentTarget);
              const text = String(data.get("text")).trim();
              if (!text) {
                setReviewError("Enter a review before submitting.");
                return;
              }
              setReviewError("");
              setSavingReview(true);
              const saved = await setReviews([
                {
                  id: crypto.randomUUID(),
                  order: id,
                  name: order.customer,
                  email: order.email,
                  rating: Number(data.get("rating")),
                  text,
                },
                ...reviews,
              ]);
              setSavingReview(false);
              if (saved === false) {
                setReviewError("Your review could not be saved. Try again.");
                return;
              }
              setReview(false);
              tell("Thank you for your review.");
            }}
          >
            <label>
              Rating
              <select name="rating">
                {[5, 4, 3, 2, 1].map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            <label>
              Review
              <textarea name="text" required maxLength={350} />
            </label>
            {reviewError && <p className="form-error" role="alert">{reviewError}</p>}
            <button className="btn solid" disabled={savingReview}>Submit Review</button>
          </form>
        </Modal>
      )}
    </PublicPage>
  );
}

export function ReservationForm({
  existing,
  done,
  staff = false,
}: {
  existing?: Reservation;
  done: (r: Reservation) => void;
  staff?: boolean;
}) {
  const { account, reservations, setReservations, records, firebase } = useApp();
  const tables = configuredTables(records["table-records"]);
  const areas = records.areas?.filter((a) => a.Status === "Active").map((a) => a.Name) ?? [
    ...new Set(tables.map((t) => t.area)),
  ];
  const [date, setDate] = useState(existing?.date ?? today());
  const [time, setTime] = useState(existing?.time ?? "19:00");
  const [guests, setGuests] = useState(existing?.guests ?? 2);
  const [area, setArea] = useState(
    tables.find((t) => t.id === existing?.table)?.area ?? areas[0] ?? "",
  );
  const [tableId, setTableId] = useState(existing?.table ?? "");
  const [error, setError] = useState("");
  const minutes = (value: string) => {
    const [hours, mins] = value.split(":").map(Number);
    return hours * 60 + mins;
  };
  const available = tables.filter(
    (t) =>
      t.area === area &&
      t.seats >= guests &&
      t.status !== "Unavailable" &&
      !reservations.some(
        (r) =>
          r.table === t.id &&
          r.date === date &&
          Math.abs(minutes(r.time) - minutes(time)) < 90 &&
          r.id !== existing?.id &&
          ["Pending", "Confirmed", "Seated"].includes(r.status),
      ),
  );
  const availableTable = available.find((table) => table.id === tableId);

  const [submitting, setSubmitting] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    if (submitting) {
      e.preventDefault();
      return;
    }
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const table = String(f.get("table"));
    if (!available.some((t) => t.id === table)) {
      setError("This table is unavailable. Choose another time or table.");
      return;
    }
    const name = String(f.get("name")).trim();
    if (!name) {
      setError("Enter the reservation name.");
      return;
    }
    const phone = String(f.get("phone")).trim();
    if (!phone) {
      setError("Enter a phone number for this reservation.");
      return;
    }
    const occasion = reservationOccasions.find((option) => option === f.get("occasion"));
    const requestedNeeds = f.getAll("needs");
    const needs = reservationNeeds.filter((option) => requestedNeeds.includes(option));
    const r: Reservation = {
      id:
        existing?.id ??
        "R-" +
          (firebase
            ? crypto.randomUUID().slice(0, 12).toUpperCase()
            : Math.max(101, ...reservations.map((r) => Number(r.id.slice(2)))) + 1),
      name,
      email: String(f.get("email")).trim().toLowerCase(),
      phone,
      date,
      time,
      guests,
      table,
      note: String(f.get("note")).trim(),
      ...(occasion ? { occasion } : {}),
      ...(needs.length ? { needs } : {}),
      status: staff ? String(f.get("status")) : "Confirmed",
    };
    setSubmitting(true);
    const saved = await setReservations(
      existing ? reservations.map((item) => (item.id === r.id ? r : item)) : [r, ...reservations],
    );
    setSubmitting(false);
    if (saved === false) {
      setError("This reservation could not be saved. Check table availability and try again.");
      return;
    }
    done(r);
  }
  return (
    <form className="stack" onSubmit={submit}>
      <div className="field-grid">
        <label>
          Full name
          <input
            name="name"
            required
            maxLength={150}
            defaultValue={existing?.name ?? (!staff ? account?.name : undefined)}
            autoComplete="name"
          />
        </label>
        <label>
          Phone number
          <input
            name="phone"
            type="tel"
            required
            maxLength={40}
            defaultValue={existing?.phone ?? (!staff ? account?.phone : undefined)}
            autoComplete="tel"
          />
        </label>
        <label>
          Email
          <input
            name="email"
            type="email"
            required
            maxLength={254}
            defaultValue={existing?.email ?? (!staff ? account?.email : undefined)}
            autoComplete="email"
          />
        </label>
        <label>
          Date
          <input
            type="date"
            min={existing?.date && existing.date < today() ? existing.date : today()}
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label>
          Time
          <input
            type="time"
            value={time}
            required
            min="12:00"
            max="22:30"
            onChange={(e) => setTime(e.target.value)}
          />
        </label>
        <label>
          Guests
          <input
            type="number"
            min="1"
            max="8"
            value={guests || ""}
            required
            onChange={(e) => setGuests(Number(e.target.value))}
          />
        </label>
        <label>
          Dining area
          <select value={area} onChange={(e) => setArea(e.target.value)}>
            {areas.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label>
          Available table
          <select
            name="table"
            required
            value={availableTable?.id ?? ""}
            onChange={(event) => setTableId(event.target.value)}
          >
            <option value="">Choose a table</option>
            {available.map((t) => (
              <option value={t.id} key={t.id}>
                {t.id} · {t.seats} seats
              </option>
            ))}
          </select>
        </label>
        <label>
          Occasion (optional)
          <select name="occasion" defaultValue={existing?.occasion ?? ""}>
            <option value="">No special occasion</option>
            {reservationOccasions.map((occasion) => (
              <option key={occasion}>{occasion}</option>
            ))}
          </select>
        </label>
        {staff && (
          <label>
            Status
            <select name="status" defaultValue={existing?.status ?? "Confirmed"}>
              {reservationStatuses.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <fieldset>
        <legend>Guest requirements (optional)</legend>
        <div className="field-grid">
          {reservationNeeds.map((need) => (
            <label className="check-field" key={need}>
              <input
                type="checkbox"
                name="needs"
                value={need}
                defaultChecked={existing?.needs?.includes(need)}
              />
              {need}
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        Special requests (optional)
        <textarea
          name="note"
          defaultValue={existing?.note}
          placeholder="E.g. dietary requests or a preferred seat"
          maxLength={240}
        />
      </label>
      {availableTable && (
        <p className="notice" aria-live="polite">
          <Icon name="calendar" size={18} />
          <span>
            {date} at {time} · {guests} {guests === 1 ? "guest" : "guests"} ·{" "}
            {availableTable.area} · {availableTable.id}
          </span>
        </p>
      )}
      {!available.length && (
        <p className="form-error" role="status">
          No tables fit this party at the selected time. Try another area or time.
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="btn solid" disabled={!available.length || submitting}>
        {existing ? "Save Reservation" : staff ? "Create Reservation" : "Confirm Reservation"}
      </button>
    </form>
  );
}

export function ReservationPreferences({ reservation }: { reservation: Reservation }) {
  const { occasion, needs, note } = reservation;
  const requirements = Array.isArray(needs) ? needs.join(", ") : "";
  if (!occasion && !requirements && !note) return null;
  return (
    <dl className="detail-list reservation-preferences">
      {occasion && (
        <div>
          <dt>Occasion</dt>
          <dd>{occasion}</dd>
        </div>
      )}
      {requirements && (
        <div>
          <dt>Guest requirements</dt>
          <dd>{requirements}</dd>
        </div>
      )}
      {note && (
        <div>
          <dt>Special requests</dt>
          <dd>{note}</dd>
        </div>
      )}
    </dl>
  );
}

export function ReservePage() {
  const [booking, setBooking] = useState<Reservation>();
  const { session, tell } = useApp();
  return (
    <PublicPage title="Reserve a table" description="Choose a time and we’ll save a seat for you.">
      <div className="info-split">
        <section className="card panel">
          {booking ? (
            <div className="confirmation stack">
              <Icon name="check" size={38} />
              <h2>Reservation confirmed</h2>
              <p>
                {booking.id} · {booking.date} at {booking.time} · {booking.guests} guests ·{" "}
                {booking.table}
              </p>
              <ReservationPreferences reservation={booking} />
              <div className="row-buttons wrap">
                <a className="btn solid" href="#/menu">
                  Explore the Menu
                </a>
                {session?.role === "Customer" && session.email === booking.email && (
                  <a className="btn quiet" href="#/customer/reservations">
                    My Reservations
                  </a>
                )}
              </div>
            </div>
          ) : (
            <ReservationForm
              done={(r) => {
                setBooking(r);
                tell("Reservation confirmed.");
              }}
            />
          )}
        </section>
        <img src="/food/interior.jpg" alt="Dining room at FoodSense Gulberg" />
      </div>
    </PublicPage>
  );
}

export function QrLanding({ id }: { id?: string }) {
  const { setTable, go, records } = useApp();
  const tables = configuredTables(records["table-records"]).filter(
    (t) => t.status !== "Unavailable",
  );
  const [selected, setSelected] = useState(tables[0]?.id ?? "");
  const table = tables.find((t) => encodeURIComponent(t.id) === id || t.id === id);
  return (
    <PublicPage
      title={id && !table ? "Invalid table code" : "Scan to Order"}
      description="FoodSense Gulberg"
    >
      <section className="card panel stack narrow">
        <Logo />
        {id && !table ? (
          <>
            <p>We couldn’t find that table. Ask your waiter for the correct table code.</p>
            <a className="btn quiet" href="#/qr">
              Choose a Demo Table
            </a>
          </>
        ) : (
          <>
            <p>
              {table
                ? "You’re ordering for " + table.id + " in " + table.area.toLowerCase() + "."
                : "Choose a table to preview the QR ordering flow."}{" "}
              No app installation required.
            </p>
            {!table && (
              <label>
                Table
                <select value={selected} onChange={(e) => setSelected(e.target.value)}>
                  {tables.map((t) => (
                    <option key={t.id}>{t.id}</option>
                  ))}
                </select>
              </label>
            )}
            <button
              className="btn solid"
              disabled={!table && !selected}
              onClick={() => {
                setTable(table?.id ?? selected);
                go("/menu");
              }}
            >
              Confirm Table & View Menu <Icon name="arrow" />
            </button>
          </>
        )}
      </section>
    </PublicPage>
  );
}

export function Profile() {
  const { account, accounts, setAccounts, tell, firebase } = useApp();
  const [error, setError] = useState("");
  const [sendingVerification, setSendingVerification] = useState(false);
  if (!account) return null;
  return (
    <div className="info-split">
      <div className="card panel">
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            setAccounts(
              accounts.map((a) =>
                a.email === account.email
                  ? {
                      ...a,
                      name: String(f.get("name")).trim() || a.name,
                      phone: String(f.get("phone")).trim(),
                    }
                  : a,
              ),
            );
            tell("Profile updated.");
          }}
        >
          <h2>Personal details</h2>
          <label>
            Full name
            <input name="name" required defaultValue={account.name} />
          </label>
          <label>
            Email
            <input defaultValue={account.email} readOnly />
          </label>
          <label>
            Phone
            <input name="phone" type="tel" defaultValue={account.phone} />
          </label>
          <button className="btn solid">Save Profile</button>
        </form>
      </div>
      <div className="card panel">
        {firebase ? (
          <div className="stack">
            <h2>Change password</h2>
            <p>Request a secure reset link for your account email.</p>
            <a href="#/forgot" className="btn quiet align-start">
              Reset password
            </a>
            <button
              className="btn quiet align-start"
              disabled={sendingVerification}
              onClick={async () => {
                setSendingVerification(true);
                try {
                  const sent = await firebaseVerifyEmail();
                  tell(
                    sent
                      ? "Check your inbox for the verification link."
                      : "Your email is already verified.",
                  );
                } catch (error) {
                  tell(firebaseMessage(error));
                } finally {
                  setSendingVerification(false);
                }
              }}
            >
              {sendingVerification ? "Sending…" : "Send Email Verification"}
            </button>
          </div>
        ) : (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const f = new FormData(form);
              if (f.get("current") !== account.password) {
                setError("The current password is incorrect.");
                return;
              }
              setAccounts(
                accounts.map((a) =>
                  a.email === account.email ? { ...a, password: String(f.get("new")) } : a,
                ),
              );
              setError("");
              form.reset();
              tell("Password updated.");
            }}
          >
            <h2>Change password</h2>
            <label>
              Current password
              <input name="current" required type="password" autoComplete="current-password" />
            </label>
            <label>
              New password
              <input
                name="new"
                required
                type="password"
                minLength={8}
                autoComplete="new-password"
              />
            </label>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button className="btn solid">Update Password</button>
          </form>
        )}
      </div>
    </div>
  );
}

const customerNav: [string, string, IconName][] = [
  ["Overview", "home", "grid"],
  ["My orders", "orders", "bag"],
  ["Reservations", "reservations", "calendar"],
  ["Favorites", "favorites", "heart"],
  ["My reviews", "reviews", "star"],
  ["Notifications", "notifications", "bell"],
  ["Profile", "profile", "users"],
];
export function CustomerPortal({ section }: { section: string }) {
  const { account, menu, orders, reservations, setReservations, reviews, signOut, tell } = useApp();
  const [cancel, setCancel] = useState<Reservation>();
  const recent = orders.filter((o) => o.email === account?.email);
  const bookings = reservations.filter((r) => r.email === account?.email);
  const personalReviews = reviews.filter((r) => r.email === account?.email);
  const title = customerNav.find(([, route]) => route === section)?.[0];
  if (!title)
    return (
      <PublicPage title="Page not found">
        <a className="btn solid" href="#/customer/home">
          Customer Overview
        </a>
      </PublicPage>
    );
  return (
    <div className="public-page customer-portal">
      <PublicHeader />
      <div className="site-width customer-layout">
        <nav className="card customer-side" aria-label="Customer account">
          {customerNav.map(([label, route, icon]) => (
            <a
              href={"#/customer/" + route}
              key={route}
              className={section === route ? "active" : ""}
            >
              <Icon name={icon} />
              {label}
            </a>
          ))}
          <button onClick={signOut}>
            <Icon name="logout" />
            Log out
          </button>
        </nav>
        <main>
          <div className="interior-title">
            <h1>{section === "home" ? "Welcome, " + account?.name.split(" ")[0] : title}</h1>
            {section === "home" && (
              <p>Pick a favorite, plan your next visit, or check your orders.</p>
            )}
          </div>
          {section === "home" && (
            <>
              <div className="row-between">
                <h2>Guest favorites</h2>
                <a className="btn quiet" href="#/menu">
                  Browse Menu
                </a>
              </div>
              <div className="dish-grid portal-dishes">
                {[...menu]
                  .filter((d) => d.available)
                  .sort((a, b) => b.popular - a.popular)
                  .slice(0, 3)
                  .map((d) => (
                    <DishCard key={d.id} dish={d} />
                  ))}
              </div>
              <div className="card panel">
                <div className="row-between">
                  <h2>Recent orders</h2>
                  <a href="#/customer/orders">See all</a>
                </div>
                {recent.length ? (
                  <div className="list-row">
                    <strong>{recent[0].id}</strong>
                    <a href={"#/order/" + recent[0].id}>Track order</a>
                  </div>
                ) : (
                  <p>No orders yet.</p>
                )}
                <h2>Upcoming reservations</h2>
                {bookings
                  .filter((r) => r.date >= today() && r.status === "Confirmed")
                  .slice(0, 2)
                  .map((r) => (
                    <p key={r.id}>
                      {r.date} at {r.time} · {r.table}
                    </p>
                  ))}
                <a className="btn quiet" href="#/reserve">
                  Reserve a Table
                </a>
              </div>
            </>
          )}
          {section === "orders" &&
            (recent.length ? (
              <div className="card panel">
                {recent.map((o) => (
                  <div className="list-row" key={o.id}>
                    <div>
                      <strong>{o.id}</strong>
                      <p>
                        {localTime(o.created)} · {money(totals(o.lines, o.discount, o.tax).total)}
                      </p>
                    </div>
                    <Badge>{o.status}</Badge>
                    <a className="btn quiet" href={"#/order/" + o.id}>
                      View Order
                    </a>
                  </div>
                ))}
              </div>
            ) : (
              <Empty title="No orders yet" text="Your orders will appear here." />
            ))}
          {section === "reservations" && (
            <>
              <a className="btn solid" href="#/reserve">
                Reserve a Table
              </a>
              {bookings.length ? (
                <div className="card panel reservations-list">
                  {bookings.map((r) => (
                    <div className="list-row" key={r.id}>
                      <div>
                        <strong>
                          {r.id} · {r.table}
                        </strong>
                        <p>
                          {r.date} at {r.time} · {r.guests} guests
                        </p>
                        <ReservationPreferences reservation={r} />
                      </div>
                      <Badge>{r.status}</Badge>
                      {["Confirmed", "Pending"].includes(r.status) && (
                        <button className="btn quiet" onClick={() => setCancel(r)}>
                          Cancel
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <Empty title="No reservations yet" text="Your bookings will appear here." />
              )}
            </>
          )}
          {section === "favorites" && <Catalog favoritesOnly />}
          {section === "reviews" &&
            (personalReviews.length ? (
              <div className="card panel">
                {personalReviews.map((r) => (
                  <div className="list-row" key={r.id}>
                    <div>
                      <strong>
                        {r.order} · {r.rating}/5
                      </strong>
                      <p>{r.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <Empty title="No reviews yet" text="You can review a completed order." />
            ))}
          {section === "notifications" &&
            (recent.length || bookings.length ? (
              <div className="card panel">
                {recent.slice(0, 6).map((o) => (
                  <div className="list-row" key={o.id}>
                    <Icon name="bell" />
                    <a href={"#/order/" + o.id}>
                      {o.id} · {o.status}
                    </a>
                  </div>
                ))}
                {bookings.slice(0, 4).map((r) => (
                  <div className="list-row" key={r.id}>
                    <Icon name="calendar" />
                    <a href="#/customer/reservations">
                      {r.id} · {r.status}
                    </a>
                  </div>
                ))}
              </div>
            ) : (
              <Empty
                title="You’re all caught up"
                text="Order and reservation updates appear here."
              />
            ))}
          {section === "profile" && <Profile />}
        </main>
      </div>
      <nav className="bottom-nav" aria-label="Mobile customer navigation">
        {(
          [
            ["Home", "/customer/home", "grid"],
            ["Menu", "/menu", "chef"],
            ["Orders", "/customer/orders", "bag"],
            ["Profile", "/customer/profile", "users"],
          ] as const
        ).map(([label, url, icon]) => (
          <a key={url} href={"#" + url}>
            <Icon name={icon} />
            {label}
          </a>
        ))}
      </nav>
      {cancel && (
        <Modal title="Cancel reservation?" close={() => setCancel(undefined)}>
          <div className="stack">
            <p>
              Cancel {cancel.id} for {cancel.date} at {cancel.time}?
            </p>
            <button
              className="btn solid"
              onClick={() => {
                setReservations(
                  reservations.map((r) => (r.id === cancel.id ? { ...r, status: "Cancelled" } : r)),
                );
                setCancel(undefined);
                tell("Reservation cancelled.");
              }}
            >
              Cancel Reservation
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
