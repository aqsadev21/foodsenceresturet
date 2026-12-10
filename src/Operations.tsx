import { lazy, Suspense, useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  branches,
  categories,
  categoryLabel,
  configuredTables,
  localTime,
  missingMenuAdditions,
  money,
  paymentMethods,
  progress,
  reservationOccasions,
  reservationStatuses,
  restaurantDay,
  statuses,
  today,
  totals,
} from "./data";
import type { Dish, Line, Order, OrderType, Reservation, Role, Status } from "./data";
import { Invoice, OrderTimeline, Profile, ReservationForm, ReservationPreferences, usePricing } from "./Customer";
import { firebaseAddMenuItems, firebaseMessage } from "./firebase";
import { getRows, RecordManager, registry, TableView } from "./Management";
import { useApp } from "./store";
import { Badge, Empty, Icon, Logo, Modal, SectionHead } from "./ui";
import type { IconName } from "./ui";
import { asPos, occupies, paymentLabel } from "../functions/posModel";
import { nextPosStatus } from "../functions/posEngine";
const Terminal = lazy(() => import("./pos/Terminal").then((module) => ({ default: module.Terminal })));
const PosOrders = lazy(() => import("./pos/PosOperations").then((module) => ({ default: module.PosOrders })));
const PosRegister = lazy(() => import("./pos/PosOperations").then((module) => ({ default: module.PosRegister })));
const PosReports = lazy(() => import("./pos/PosOperations").then((module) => ({ default: module.PosReports })));

type NavItem = [string, string, IconName];
const adminNav: { label: string; items: NavItem[] }[] = [
  {
    label: "Workspace",
    items: [
      ["Dashboard", "dashboard", "grid"],
      ["POS System", "pos", "card"],
      ["Menu management", "menu", "menu"],
      ["Orders", "orders", "bag"],
      ["Kitchen display", "kitchen", "chef"],
      ["Reservations", "reservations", "calendar"],
      ["Billing & invoices", "billing", "card"],
      ["Inventory", "stock", "box"],
      ["Staff", "staff", "users"],
      ["Reports & analytics", "reports", "chart"],
    ],
  },
  {
    label: "Point of sale",
    items: [
      ["POS orders", "pos-orders", "bag"],
      ["Cash register", "pos-register", "card"],
      ["POS reports", "pos-reports", "chart"],
      ["POS settings", "pos-settings", "settings"],
    ],
  },
  {
    label: "Restaurant",
    items: [
      ["Restaurants", "restaurants", "chef"],
      ["Branches", "branches", "pin"],
      ["Food categories", "categories", "grid"],
      ["Food sizes", "sizes", "box"],
      ["Ingredients", "ingredients", "box"],
    ],
  },
  {
    label: "Service",
    items: [
      ["Dining floor", "tables", "grid"],
      ["Dining tables", "table-records", "grid"],
      ["Dining areas", "areas", "pin"],
      ["QR codes", "qr", "qr"],
      ["Order types", "order-types", "bag"],
      ["Active cart", "active-cart", "bag"],
      ["Reservation statuses", "reservation-statuses", "calendar"],
    ],
  },
  {
    label: "Finance & stock",
    items: [
      ["Payments", "payments", "card"],
      ["Payment methods", "payment-methods", "card"],
      ["Discounts", "discounts", "card"],
      ["Coupons", "coupons", "card"],
      ["Coupon usage", "coupon-usage", "card"],
      ["Tax settings", "taxes", "settings"],
      ["Low stock alerts", "low-stock", "bell"],
      ["Suppliers", "suppliers", "users"],
      ["Purchases", "purchases", "bag"],
      ["Stock movements", "movements", "clock"],
      ["Measurement units", "units", "box"],
    ],
  },
  {
    label: "People & system",
    items: [
      ["Departments", "departments", "grid"],
      ["Work shifts", "shifts", "clock"],
      ["Attendance", "attendance", "calendar"],
      ["Customers", "customers", "users"],
      ["Reviews", "reviews", "star"],
      ["Notifications", "notifications", "bell"],
      ["Users", "users", "users"],
      ["Roles and permissions", "roles", "settings"],
      ["Active sessions", "sessions", "clock"],
      ["Audit logs", "audit", "clock"],
      ["Settings", "settings", "settings"],
      ["API overview", "api", "globe"],
    ],
  },
];
type WorkspaceRole = Exclude<Role, "Customer">;
const limitedNav: Record<Exclude<WorkspaceRole, "Admin">, { label: string; items: NavItem[] }[]> = {
  Cashier: [{ label: "Point of sale", items: [["POS System", "pos", "card"], ["POS orders", "pos-orders", "bag"], ["Cash register", "pos-register", "clock"]] }],
  Manager: [{ label: "Point of sale", items: [["POS reports", "pos-reports", "chart"], ["POS orders & refunds", "pos-orders", "bag"], ["Cash register", "pos-register", "card"]] }],
  Chef: [
    {
      label: "Kitchen",
      items: [
        ["Kitchen display", "kitchen", "chef"],
        ["Order history", "history", "clock"],
        ["Menu items", "menu", "menu"],
      ],
    },
  ],
  Waiter: [
    {
      label: "Dining service",
      items: [
        ["Assigned tables", "tables", "grid"],
        ["POS System", "pos", "card"],
        ["POS orders", "pos-orders", "bag"],
        ["Create customer order", "create-order", "plus"],
        ["Active orders", "orders", "bag"],
        ["Ready to serve", "ready", "chef"],
        ["Served orders", "served", "check"],
        ["Order history", "history", "clock"],
      ],
    },
  ],
};
const subtitles: Record<string, string> = {
  dashboard: "Track restaurant performance and keep service moving.",
  menu: "Manage dishes, serving sizes, prices and availability.",
  orders: "Track and manage orders across service channels.",
  kitchen: "Manage preparation from acceptance to the service pass.",
  reservations: "View bookings, table assignments, and upcoming guests.",
  tables: "See who’s seated and what each table needs.",
  qr: "Print table cards and preview contactless ordering.",
  billing: "Generate invoices and record demo payments.",
  reports: "See sales and operations across your restaurant.",
  purchases: "Record supplier deliveries and update stock on receipt.",
};
const dateFormatter = new Intl.DateTimeFormat("en-PK", {
  dateStyle: "long",
  timeZone: "Asia/Karachi",
});
const ticks = (xs: number[]) => xs.map((value, i) => [i * 100, 156 - value] as const);

function downloadCSV(filename: string, rows: (string | number)[][]) {
  const safe = (value: string | number) => {
    const raw = String(value);
    const sanitized = typeof value === "string" && /^[=+@\-\t\r]/.test(raw) ? "'" + raw : raw;
    return '"' + sanitized.replace(/"/g, '""') + '"';
  };
  const url = URL.createObjectURL(
    new Blob([rows.map((row) => row.map(safe).join(",")).join("\r\n")], {
      type: "text/csv;charset=utf-8;",
    }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function KPI({
  label,
  value,
  icon,
  tone = "wine",
}: {
  label: string;
  value: string | number;
  icon: IconName;
  tone?: string;
}) {
  return (
    <article className="card kpi">
      <div className={"kpi-icon " + tone}>
        <Icon name={icon} size={21} />
      </div>
      <div>
        <p>{label}</p>
        <h3>{value}</h3>
      </div>
    </article>
  );
}

function SalesChart({
  values,
  title = "Sales overview",
  caption = "Revenue in PKR",
  bars = false,
}: {
  values: { label: string; amount: number }[];
  title?: string;
  caption?: string;
  bars?: boolean;
}) {
  if (!values.length)
    return (
      <section className="card chart-card">
        <SectionHead title={title} caption={caption} />
        <Empty title="No data for this view" text="Try another date range or branch." />
      </section>
    );
  const peak = Math.max(...values.map((v) => v.amount), 1);
  const coords = ticks(values.map((v) => (v.amount / peak) * 132));
  const path = coords.map(([x, y], i) => (i === 0 ? "M" : "L") + x + " " + y).join(" ");
  const width = Math.max(100, (values.length - 1) * 100);
  return (
    <section className="card chart-card">
      <SectionHead title={title} caption={caption} />
      {bars ? (
        <div className="bar-chart" aria-label={title}>
          {values.map((v, i) => (
            <div key={v.label + i}>
              <b>{v.amount.toLocaleString()}</b>
              <i style={{ height: (v.amount / peak) * 80 + "%" }} />
              <span>{v.label}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="line-chart">
          <div className="y-labels">
            {[1, 0.75, 0.5, 0.25, 0].map((r) => (
              <span key={r}>{Math.round(peak * r).toLocaleString()}</span>
            ))}
          </div>
          <svg
            viewBox={`0 0 ${width} 168`}
            preserveAspectRatio="none"
            role="img"
            aria-label={values.map((v) => v.label + " " + v.amount).join(", ")}
          >
            <defs>
              <linearGradient id="chart-fill" x2="0" y2="1">
                <stop stopColor="#c1121f" stopOpacity=".19" />
                <stop offset="1" stopColor="#c1121f" stopOpacity=".01" />
              </linearGradient>
            </defs>
            {[24, 57, 90, 123, 156].map((y) => (
              <path key={y} className="gridline" d={`M0 ${y}h${width}`} />
            ))}
            <path fill="url(#chart-fill)" d={path + ` L${coords.at(-1)?.[0] ?? 0} 156 L0 156Z`} />
            <path className="line" vectorEffect="non-scaling-stroke" d={path} />
            {coords.map(([x, y], i) => (
              <circle key={x} cx={x} cy={y} r="3">
                <title>
                  {values[i].label} · {money(values[i].amount)}
                </title>
              </circle>
            ))}
          </svg>
          <div className="x-labels">
            {values.map((v, i) => (
              <span key={v.label + i}>{v.label}</span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function ChannelChart({ orders }: { orders: Order[] }) {
  const lines = ["Dine-in", "Takeaway", "Delivery"].map((type) => ({
    type,
    count: orders.filter((o) => o.type === type).length,
  }));
  const first = orders.length ? (lines[0].count / orders.length) * 100 : 0;
  const second = orders.length ? first + (lines[1].count / orders.length) * 100 : 0;
  return (
    <section className="card order-types">
      <SectionHead title="Orders by type" caption="Service channel breakdown" />
      <div className="donut-row">
        <div
          className="donut"
          style={{
            background: orders.length
              ? `conic-gradient(var(--wine) 0 ${first}%,var(--coral) ${first}% ${second}%,var(--orange) ${second}% 100%)`
              : "#ebedf0",
          }}
        >
          <div>
            <strong>{orders.length}</strong>
            <small>orders</small>
          </div>
        </div>
        <div className="legend">
          {lines.map((line, i) => (
            <p key={line.type}>
              <i className={"l" + (i + 1)} />
              {line.type}
              <strong>{orders.length ? Math.round((line.count / orders.length) * 100) : 0}%</strong>
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}
const orderTotal = (o: Order) => o.pos ? o.pos.bill.total / 100 : totals(o.lines, o.discount, o.tax).total;
const orderPaymentLabel = (order: Order) => order.pos ? paymentLabel(order.pos) : order.paid ? "Paid" : "Unpaid";
const actionLabel = (target: Status) => target === "Preparing" ? "Start cooking" : target === "Ready" ? "Mark as ready" : "Complete ticket";

function Dashboard() {
  const { orders, reservations, menu, records, account } = useApp();
  const tables = configuredTables(records["table-records"]).filter(
    (t) => t.status !== "Unavailable",
  );
  const valid = orders.filter((o) => o.status !== "Cancelled");
  const paid = valid.filter((o) => o.paid);
  const low = getRows(records, "stock").filter((r) => Number(r.Quantity) < Number(r.Minimum));
  const customers = new Set(valid.map((o) => o.email || o.customer)).size;
  const active = valid.filter((o) => o.status !== "Completed");
  const pending = active.filter((o) => o.status === "Pending").length;
  const kitchenQueue = active.filter(
    (o) => o.status === "Confirmed" || o.status === "Preparing",
  ).length;
  const unpaidBills = valid.filter(
    (o) => !o.paid && (o.billed || o.status === "Served" || o.status === "Completed"),
  ).length;
  const quickLinks: [string, string, IconName, string][] = [
    ["Orders", "orders", "bag", `${pending} pending`],
    ["Kitchen", "kitchen", "chef", `${kitchenQueue} in progress`],
    ["Billing", "billing", "card", `${unpaidBills} unpaid`],
    ["Inventory", "low-stock", "box", `${low.length} low stock`],
  ];
  const todaySales = paid
    .filter((o) => restaurantDay(o.created) === today())
    .reduce((total, o) => total + orderTotal(o), 0);
  const week = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label, i) => ({
    label,
    amount: [12450, 19670, 17240, 27560, 25800, 39630, 43850][i] + (i === 6 ? todaySales : 0),
  }));
  const cards: [string, string | number, IconName, string][] = [
    ["Total revenue", money(paid.reduce((total, o) => total + orderTotal(o), 0)), "trend", "wine"],
    ["Total orders", valid.length, "bag", "orange"],
    [
      "Active reservations",
      reservations.filter((r) => r.status === "Confirmed").length,
      "calendar",
      "blue",
    ],
    ["Low stock items", low.length, "box", "amber"],
    ["Today's sales", money(todaySales), "card", "wine"],
    ["Pending orders", pending, "clock", "orange"],
    [
      "Available tables",
      tables.filter(
        (t) =>
          !active.some((o) => o.table === t.id) &&
          !reservations.some(
            (r) => r.table === t.id && r.date === today() && r.status === "Confirmed",
          ),
      ).length,
      "grid",
      "blue",
    ],
    ["Customers served", customers, "users", "amber"],
  ];
  return (
    <>
      <div className="workspace-welcome">
        <div>
          <h2>Welcome, {account?.name.split(" ")[0]}</h2>
          <p>FoodSense Gulberg · {dateFormatter.format(new Date())}</p>
        </div>
        <a className="btn quiet" href="#/admin/orders">
          View Orders <Icon name="arrow" size={16} />
        </a>
      </div>
      <div className="kpi-grid">
        {cards.map(([label, value, icon, tone]) => (
          <KPI key={label} {...{ label, value, icon, tone }} />
        ))}
      </div>
      <nav className="admin-quick-links" aria-label="Quick access">
        {quickLinks.map(([label, section, icon, summary]) => (
          <a className="card admin-quick-link" key={section} href={"#/admin/" + section}>
            <span className="admin-quick-icon">
              <Icon name={icon} size={18} />
            </span>
            <span>
              <strong>{label}</strong>
              <small>{summary}</small>
            </span>
            <Icon name="arrow" size={16} />
          </a>
        ))}
      </nav>
      <div className="dash-grid">
        <SalesChart values={week} caption="Sample weekly revenue and today’s demo payments" />
        <section className="card best-sellers">
          <SectionHead title="Best-selling dishes" caption="Sample weekly sales" />
          {[...menu]
            .sort((a, b) => b.popular - a.popular)
            .slice(0, 4)
            .map((d) => (
              <div className="seller" key={d.id}>
                <img className="food-thumb" src={d.image} alt="" />
                <div>
                  <strong>{d.name}</strong>
                  <small>{d.popular} orders</small>
                </div>
                <b>{money(d.sizes[0].price)}</b>
              </div>
            ))}
        </section>
      </div>
      <div className="dash-grid">
        <section className="card orders-card">
          <SectionHead title="Recent orders" action={<a href="#/admin/orders">View all</a>} />
          <TableView
            columns={["Order", "Customer", "Total", "Status"]}
            rows={orders.slice(0, 5).map((o) => ({
              id: o.id,
              cells: [
                <strong>{o.id}</strong>,
                o.customer,
                money(orderTotal(o)),
                <Badge>{o.status}</Badge>,
              ],
            }))}
          />
        </section>
        <ChannelChart orders={valid} />
      </div>
      <div className="dash-grid">
        <section className="card panel">
          <SectionHead
            title="Recent transactions"
            action={<a href="#/admin/payments">View payments</a>}
          />
          {paid.slice(0, 4).map((o) => (
            <div className="list-row" key={o.id}>
              <strong>{o.id}</strong>
              <span>{o.payment}</span>
              <b>{money(orderTotal(o))}</b>
            </div>
          ))}
        </section>
        <section className="card panel">
          <SectionHead
            title="Inventory alerts"
            action={<a href="#/admin/low-stock">View alerts</a>}
          />
          {low.map((r) => (
            <div className="list-row" key={r.id}>
              <strong>{r.Item}</strong>
              <Badge>Low stock</Badge>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}

function Search({
  value,
  change,
  placeholder,
}: {
  value: string;
  change: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className="search-box">
      <Icon name="search" />
      <input
        aria-label={placeholder}
        value={value}
        onChange={(e) => change(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}

function MenuManager({ readOnly = false }: { readOnly?: boolean }) {
  const { menu, setMenu, records, tell, firebase, session } = useApp();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All categories");
  const [state, setState] = useState("All statuses");
  const [edit, setEdit] = useState<Dish | null | undefined>();
  const [view, setView] = useState<Dish>();
  const [remove, setRemove] = useState<Dish>();
  const [error, setError] = useState("");
  const [image, setImage] = useState("");
  const [prices, setPrices] = useState<(Dish["sizes"][number] & { draftId: string })[]>([]);
  const [addingDefaults, setAddingDefaults] = useState(false);
  const defaults = firebase && session?.role === "Admin" ? missingMenuAdditions(menu) : [];
  const categoryOptions = [
    ...new Set([
      ...categories,
      ...getRows(records, "categories")
        .filter((r) => r.Status === "Active")
        .map((r) => r.Name),
    ]),
  ];
  function open(dish: Dish | null) {
    setImage(dish?.image ?? "");
    setPrices((dish?.sizes ?? [{ name: "Single serving", price: 0 }]).map((size) => ({ ...size, draftId: crypto.randomUUID() })));
    setError("");
    setEdit(dish);
  }
  async function addDefaults() {
    setAddingDefaults(true);
    try {
      const count = await firebaseAddMenuItems(defaults);
      tell(count ? `Added ${count} menu items.` : "These menu items are already available.");
    } catch (error) {
      tell(firebaseMessage(error, "Could not add the menu items. Try again."));
    } finally {
      setAddingDefaults(false);
    }
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get("name")).trim();
    if (!name || prices.some((s) => !s.name.trim() || s.price <= 0)) {
      setError("Enter a dish name and a positive price for each size.");
      return;
    }
    if (menu.some((d) => d.id !== edit?.id && d.name.toLowerCase() === name.toLowerCase())) {
      setError("A dish with this name already exists.");
      return;
    }
    const sizes = prices.map((size, index) => ({ price: size.price, name: size.name.trim(),
      recipe: Object.fromEntries(f.getAll("ingredients").flatMap((ingredient) => {
        const field = String(f.get(`variant:${index}:${ingredient}`) ?? "").trim();
        return field && Number.isFinite(Number(field)) ? [[String(ingredient), Number(field)]] : [];
      })),
    }));
    if (new Set(sizes.map((s) => s.name.toLowerCase())).size !== sizes.length) {
      setError("Use a different name for each serving size.");
      return;
    }
    const next: Dish = {
      id: edit?.id ?? crypto.randomUUID(),
      name,
      category: String(f.get("category")),
      description: String(f.get("description")).trim(),
      image: image || "/foodsense-hero.png",
      available: f.get("available") === "on",
      sizes,
      rating: edit?.rating ?? 0,
      popular: edit?.popular ?? 0,
      ingredients: f.getAll("ingredients").join(", "),
      recipe: Object.fromEntries(f.getAll("ingredients").flatMap((entry) => {
        const quantity = Number(f.get("recipe:" + String(entry)));
        return quantity > 0 && Number.isFinite(quantity) ? [[String(entry), quantity]] : [];
      })),
    };
    setMenu(edit ? menu.map((d) => (d.id === edit.id ? next : d)) : [next, ...menu]);
    setEdit(undefined);
    tell("Menu item saved.");
  }
  const entries = menu.filter(
    (d) =>
      (category === "All categories" || d.category === category) &&
      (state === "All statuses" || d.available === (state === "Available")) &&
      [d.name, d.category, categoryLabel(d.category), d.description].some((s) =>
        s.toLowerCase().includes(query.toLowerCase()),
      ),
  );
  return (
    <>
      <div className="workspace-toolbar">
        <Search value={query} change={setQuery} placeholder="Search menu items..." />
        <select
          aria-label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option>All categories</option>
          {categoryOptions.map((c) => (
            <option key={c} value={c}>{categoryLabel(c)}</option>
          ))}
        </select>
        <select aria-label="Availability" value={state} onChange={(e) => setState(e.target.value)}>
          <option>All statuses</option>
          <option>Available</option>
          <option>Unavailable</option>
        </select>
        {!readOnly && (
          <button className="btn solid" onClick={() => open(null)}>
            <Icon name="plus" /> Add Menu Item
          </button>
        )}
        {defaults.length > 0 && (
          <button className="btn quiet" onClick={addDefaults} disabled={addingDefaults}>
            {addingDefaults ? "Adding menu items…" : "Add Missing Menu Items"}
          </button>
        )}
      </div>
      <TableView
        columns={["Dish", "Category", "From", "Availability", "Actions"]}
        rows={entries.map((d) => ({
          id: d.id,
          cells: [
            <div className="table-food">
              <img src={d.image} alt="" />
              <strong>{d.name}</strong>
            </div>,
            categoryLabel(d.category),
            money(d.sizes[0].price),
            <Badge>{d.available ? "Available" : "Unavailable"}</Badge>,
            <div className="table-buttons">
              <button onClick={() => setView(d)}>View</button>
              {!readOnly && (
                <>
                  <button onClick={() => open(d)}>Edit</button>
                  <button className="danger-text" onClick={() => setRemove(d)}>
                    Delete
                  </button>
                </>
              )}
            </div>,
          ],
        }))}
      />
      {view && (
        <Modal title={view.name} close={() => setView(undefined)}>
          <div className="stack">
            <img className="dialog-dish" src={view.image} alt={view.name} />
            <p>{view.description}</p>
            <p>{view.ingredients || "Ingredients haven’t been added."}</p>
            {view.sizes.map((s) => (
              <div className="row-between" key={s.name}>
                <strong>{s.name}</strong>
                <span>{money(s.price)}</span>
              </div>
            ))}
          </div>
        </Modal>
      )}
      {edit !== undefined && (
        <Modal title={edit ? "Edit menu item" : "Add menu item"} close={() => setEdit(undefined)}>
          <form className="stack" onSubmit={save}>
            <div className="field-grid">
              <label>
                Dish name
                <input name="name" required defaultValue={edit?.name} />
              </label>
              <label>
                Category
                <select name="category" defaultValue={edit?.category}>
                  {categoryOptions.map((c) => (
                    <option key={c} value={c}>{categoryLabel(c)}</option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Description
              <textarea name="description" required defaultValue={edit?.description} />
            </label>
            <label>
              Dish image
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (
                    file.size > 500000 ||
                    !["image/png", "image/jpeg", "image/webp"].includes(file.type)
                  ) {
                    setError("Choose a PNG, JPEG or WebP image under 500 KB.");
                    e.target.value = "";
                    return;
                  }
                  const reader = new FileReader();
                  reader.onload = () => {
                    setImage(String(reader.result));
                    setError("");
                  };
                  reader.readAsDataURL(file);
                }}
              />
            </label>
            {image && <img className="upload-preview" src={image} alt="Menu image preview" />}
            <fieldset className="stack">
              <legend>Serving sizes and prices</legend>
              {prices.map((s, i) => (
                <div className="price-fields" key={s.draftId}>
                  <label>
                    Size
                    <input
                      required
                      value={s.name}
                      list="size-options"
                      onChange={(e) =>
                        setPrices(
                          prices.map((p, j) => (j === i ? { ...p, name: e.target.value } : p)),
                        )
                      }
                    />
                  </label>
                  <label>
                    Price (PKR)
                    <input
                      type="number"
                      required
                      min=".01"
                      step=".01"
                      value={s.price || ""}
                      onChange={(e) =>
                        setPrices(
                          prices.map((p, j) =>
                            j === i ? { ...p, price: Number(e.target.value) } : p,
                          ),
                        )
                      }
                    />
                  </label>
                  <button
                    className="icon-btn"
                    type="button"
                    disabled={prices.length < 2}
                    aria-label="Remove serving size"
                    onClick={() => setPrices(prices.filter((_, j) => j !== i))}
                  >
                    <Icon name="close" size={16} />
                  </button>
                </div>
              ))}
              <datalist id="size-options">
                {getRows(records, "sizes").map((s) => (
                  <option key={s.id} value={s.Name} />
                ))}
              </datalist>
              <button
                type="button"
                className="btn quiet align-start"
                onClick={() => setPrices([...prices, { name: "", price: 0, draftId: crypto.randomUUID() }])}
              >
                Add Serving Size
              </button>
            </fieldset>
            <label>
              Ingredients
              <select name="ingredients" multiple defaultValue={edit?.ingredients.split(", ")}>
                {getRows(records, "ingredients").map((i) => (
                  <option key={i.id}>{i.Name}</option>
                ))}
              </select>
            </label>
            <details className="stack">
              <summary>Stock quantities per serving</summary>
              <p className="muted">Select the ingredients above, then enter the quantity used per serving. A size can override the base quantity. Enter zero to skip that ingredient for the size.</p>
              <div className="form-grid">
                {getRows(records, "ingredients").map((ingredient) => <label key={ingredient.id}>
                  {ingredient.Name} ({ingredient.Unit})
                  <input type="number" name={"recipe:" + ingredient.Name} min="0" max="1000" step=".000001" defaultValue={edit?.recipe?.[ingredient.Name]} />
                </label>)}
              </div>
              {prices.map((size, index) => (prices.length > 1 || Boolean(Object.keys(size.recipe ?? {}).length)) && <fieldset className="stack" key={size.draftId}>
                <legend>{size.name || `Size ${index + 1}`} overrides</legend>
                <div className="form-grid">{getRows(records, "ingredients").map((ingredient) => <label key={ingredient.id}>
                  {ingredient.Name} ({ingredient.Unit})
                  <input type="number" name={`variant:${index}:${ingredient.Name}`} min="0" max="1000" step=".000001" defaultValue={size.recipe?.[ingredient.Name]} />
                </label>)}</div>
              </fieldset>)}
            </details>
            <label className="check-field">
              <input type="checkbox" name="available" defaultChecked={edit?.available ?? true} />{" "}
              Available to order
            </label>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="row-buttons">
              <button type="button" className="btn quiet" onClick={() => setEdit(undefined)}>
                Cancel
              </button>
              <button className="btn solid">Save Menu Item</button>
            </div>
          </form>
        </Modal>
      )}
      {remove && (
        <Modal title="Delete menu item?" close={() => setRemove(undefined)}>
          <div className="stack">
            <p>{remove.name} will be removed from the menu.</p>
            <div className="row-buttons">
              <button className="btn quiet" onClick={() => setRemove(undefined)}>
                Cancel
              </button>
              <button
                className="btn solid"
                onClick={() => {
                  setMenu(menu.filter((d) => d.id !== remove.id));
                  setRemove(undefined);
                  tell("Menu item removed.");
                }}
              >
                Delete Dish
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

const nextAction: Partial<Record<Status, string>> = {
  Pending: "Accept Order",
  Confirmed: "Start Cooking",
  Preparing: "Mark as Ready",
  Ready: "Serve Order",
  Served: "Complete Order",
};
function OrderEditor({
  order,
  table,
  save,
}: {
  order?: Order;
  table?: string;
  save: (order: Order) => void;
}) {
  const { menu, orders, records, firebase } = useApp();
  const { tax } = usePricing();
  const tables = configuredTables(records["table-records"]).filter(
    (t) => t.status !== "Unavailable",
  );
  const [items, setItems] = useState<Line[]>(order?.lines ?? []);
  const [type, setType] = useState<OrderType>(order?.type ?? "Dine-in");
  const [dishId, setDishId] = useState(menu.find((d) => d.available)?.id ?? "");
  const [size, setSize] = useState("");
  const [count, setCount] = useState(1);
  const [error, setError] = useState("");
  const dish = menu.find((d) => d.id === dishId && d.available);
  function add() {
    const price = dish?.sizes.find((s) => s.name === size) ?? dish?.sizes[0];
    if (!dish || !price || count < 1 || count > 20 || !Number.isInteger(count)) {
      setError("Select a dish and enter a quantity from 1 to 20.");
      return;
    }
    const key = dish.id + ":" + price.name;
    const old = items.find((i) => i.key === key);
    if (firebase && !old && items.length >= 10) {
      setError("An order can include up to 10 different entries.");
      return;
    }
    if (old && old.quantity + count > 20) {
      setError("A single dish can have up to 20 servings.");
      return;
    }
    const item = {
      key,
      dishId: dish.id,
      name: dish.name,
      image: firebase && dish.image.startsWith("data:") ? "/foodsense-hero.png" : dish.image,
      size: price.name,
      price: price.price,
      quantity: count,
      note: "",
    };
    setItems(
      old
        ? items.map((i) => (i.key === key ? { ...i, quantity: i.quantity + count } : i))
        : [...items, item],
    );
    setError("");
    setCount(1);
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const customer = String(data.get("customer")).trim();
    if (!items.length || !customer) {
      setError("Enter a customer name and add at least one dish.");
      return;
    }
    const selectedTable = type === "Dine-in" ? String(data.get("table")) : "";
    if (type === "Dine-in" && !tables.some((t) => t.id === selectedTable)) {
      setError("Select a table for this order.");
      return;
    }
    const now = new Date().toISOString();
    const identity = order ?? {
      id:
        "FS-" +
        (firebase
          ? crypto.randomUUID().slice(0, 12).toUpperCase()
          : Math.max(2050, ...orders.map((o) => Number(o.id.slice(3)))) + 1),
      created: now,
      status: "Pending" as const,
      history: [{ status: "Pending" as const, at: now }],
      paid: false,
      billed: false,
      payment: paymentMethods[0],
      discount: 0,
      tax,
      coupon: "",
      branch: branches[0],
    };
    save({
      ...identity,
      customer,
      email: String(data.get("email")).trim().toLowerCase(),
      table: selectedTable,
      type,
      lines: items,
      note: String(data.get("note")).trim(),
      address: type === "Delivery" ? String(data.get("address")).trim() : "",
    });
  }
  return (
    <form className="stack" onSubmit={submit}>
      <div className="field-grid">
        <label>
          Customer name
          <input name="customer" required defaultValue={order?.customer} />
        </label>
        <label>
          Customer email
          <input name="email" type="email" defaultValue={order?.email} />
        </label>
        <label>
          Order type
          <select value={type} onChange={(e) => setType(e.target.value as OrderType)}>
            <option>Dine-in</option>
            <option>Takeaway</option>
            <option>Delivery</option>
          </select>
        </label>
        {type === "Dine-in" && (
          <label>
            Table
            <select name="table" defaultValue={order?.table || table || tables[0]?.id || ""}>
              {tables.map((t) => (
                <option key={t.id}>{t.id}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      {type === "Delivery" && (
        <label>
          Delivery address
          <input name="address" required defaultValue={order?.address} />
        </label>
      )}
      <fieldset className="stack">
        <legend>Order items</legend>
        <div className="field-grid">
          <label>
            Dish
            <select
              value={dishId}
              onChange={(e) => {
                setDishId(e.target.value);
                setSize("");
              }}
            >
              {menu
                .filter((d) => d.available)
                .map((d) => (
                  <option value={d.id} key={d.id}>
                    {d.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Serving size
            <select
              value={size || dish?.sizes[0]?.name || ""}
              onChange={(e) => setSize(e.target.value)}
            >
              {dish?.sizes.map((s) => (
                <option key={s.name} value={s.name}>
                  {s.name} · {money(s.price)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Quantity
            <input
              type="number"
              min="1"
              max="20"
              value={count || ""}
              onChange={(e) => setCount(Number(e.target.value))}
            />
          </label>
          <button className="btn quiet align-end" type="button" onClick={add}>
            Add Item
          </button>
        </div>
        {items.map((item) => (
          <div className="list-row" key={item.key}>
            <span>
              {item.quantity} × {item.name} · {item.size}
            </span>
            <button
              type="button"
              className="btn quiet"
              onClick={() => setItems(items.filter((i) => i.key !== item.key))}
            >
              Remove
            </button>
          </div>
        ))}
      </fieldset>
      <label>
        Order note
        <textarea name="note" defaultValue={order?.note} />
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="btn solid">{order ? "Save Order" : "Create Order"}</button>
    </form>
  );
}

function OrderDetails({ id, close, role }: { id: string; close: () => void; role: Role }) {
  const { orders, advance, setOrders, tell, go } = useApp();
  const order = orders.find((o) => o.id === id);
  const [invoice, setInvoice] = useState(false);
  const [cancel, setCancel] = useState(false);
  if (!order) return null;
  const pos = asPos(order);
  const next = pos ? nextPosStatus(pos, role) : progress[progress.indexOf(order.status as (typeof progress)[number]) + 1];
  const actionAllowed =
    Boolean(pos && next) || role === "Admin" ||
    (role === "Chef" && ["Pending", "Confirmed", "Preparing"].includes(order.status)) ||
    (role === "Waiter" && ["Ready", "Served"].includes(order.status));
  const canBill = !pos && (role === "Admin" || role === "Waiter") && ["Served", "Completed"].includes(order.status);
  return (
    <Modal title={invoice ? "Invoice · " + order.id : "Order " + order.id} close={close}>
      {invoice ? (
        <Invoice order={order} />
      ) : (
        <div className="stack">
          <div className="row-between">
            <strong>
              {order.customer} · {order.table || order.type}
            </strong>
            <Badge>{order.status}</Badge>
          </div>
          <div className="muted">
            {localTime(order.created)} · {order.branch}
          </div>
          {order.address && <p>{order.address}</p>}
          {order.note && <div className="notice">{order.note}</div>}
          <ul className="receipt-items">
            {order.lines.map((l) => (
              <li key={l.key}>
                {l.quantity} × {l.name} · {l.size}
                {l.note && <small>{l.note}</small>}
              </li>
            ))}
          </ul>
          <div className="row-between">
            <b>{money(orderTotal(order))}</b>
            <Badge>{orderPaymentLabel(order)}</Badge>
          </div>
          <OrderTimeline order={order} />
          {cancel ? (
            <div className="notice">
              <span>Cancel this order?</span>
              <button className="btn quiet" onClick={() => setCancel(false)}>
                Keep Order
              </button>
              <button
                className="btn solid"
                onClick={() => {
                  advance(order, "Cancelled");
                  setCancel(false);
                }}
              >
                Confirm Cancellation
              </button>
            </div>
          ) : (
            <div className="row-buttons wrap">
              {role === "Admin" && !pos &&
                ["Pending", "Confirmed", "Preparing"].includes(order.status) &&
                !order.paid && (
                  <button className="btn quiet danger-text" onClick={() => setCancel(true)}>
                    Cancel Order
                  </button>
                )}
              {actionAllowed && next && (pos || nextAction[order.status]) && (
                <button className="btn solid" onClick={() => advance(order, next)}>
                  {pos ? actionLabel(next) : nextAction[order.status]}
                </button>
              )}
              {pos && (role === "Admin" || role === "Waiter") && (role !== "Waiter" || order.type === "Dine-in") && (
                <button className="btn quiet" onClick={() => go("/" + role.toLowerCase() + "/pos-orders?order=" + order.id)}>Open POS order</button>
              )}
              {canBill &&
                (order.billed ? (
                  <button className="btn quiet" onClick={() => setInvoice(true)}>
                    View Invoice
                  </button>
                ) : (
                  <button
                    className="btn quiet"
                    onClick={() => {
                      setOrders(orders.map((o) => (o.id === id ? { ...o, billed: true } : o)));
                      tell(role === "Waiter" ? "Bill requested." : "Invoice generated.");
                    }}
                  >
                    {role === "Waiter" ? "Request Bill" : "Generate Invoice"}
                  </button>
                ))}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

function OrdersManager({
  role,
  filter = "All orders",
  create = false,
}: {
  role: Role;
  filter?: string;
  create?: boolean;
}) {
  const { orders, setOrders, tell } = useApp();
  const [status, setStatus] = useState(filter);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");
  const [edit, setEdit] = useState<Order | null | undefined>(create ? null : undefined);
  const [page, setPage] = useState(1);
  const [editorVersion, setEditorVersion] = useState(0);
  const all = role === "Waiter" ? orders.filter((o) => o.type === "Dine-in") : orders;
  const results = all.filter(
    (o) =>
      [o.id, o.customer, o.table].some((s) => s.toLowerCase().includes(query.toLowerCase())) &&
      (status === "All orders" ||
        (status === "History"
          ? ["Served", "Completed", "Cancelled"].includes(o.status)
          : status === "Active"
            ? !["Completed", "Cancelled"].includes(o.status)
            : status === o.status)),
  );
  const pages = Math.max(1, Math.ceil(results.length / 8));
  const cur = Math.min(page, pages);
  function save(order: Order) {
    setOrders(edit ? orders.map((o) => (o.id === order.id ? order : o)) : [order, ...orders]);
    setEdit(undefined);
    tell(edit ? "Order updated." : "Order sent to the kitchen.");
    setSelected(order.id);
    if (create) setEditorVersion(editorVersion + 1);
  }
  if (create)
    return (
      <section className="card panel narrow">
        <OrderEditor key={editorVersion} save={save} />
        {selected && <OrderDetails id={selected} close={() => setSelected("")} role={role} />}
      </section>
    );
  return (
    <>
      <div className="workspace-toolbar">
        <Search
          value={query}
          change={(v) => {
            setPage(1);
            setQuery(v);
          }}
          placeholder="Search orders..."
        />
        {(role === "Admin" || role === "Waiter") && (
          <button className="btn solid" onClick={() => setEdit(null)}>
            <Icon name="plus" /> Create Order
          </button>
        )}
      </div>
      {filter === "All orders" && (
        <div className="tabs">
          {["All orders", ...statuses].map((s) => (
            <button
              key={s}
              aria-pressed={status === s}
              className={status === s ? "active" : ""}
              onClick={() => {
                setStatus(s);
                setPage(1);
              }}
            >
              {s}{" "}
              <span>
                {s === "All orders" ? all.length : all.filter((o) => o.status === s).length}
              </span>
            </button>
          ))}
        </div>
      )}
      <TableView
        columns={[
          "Order ID",
          "Customer",
          "Table",
          "Channel",
          "Placed",
          "Total",
          "Payment",
          "Status",
          "Actions",
        ]}
        rows={results.slice((cur - 1) * 8, cur * 8).map((o) => ({
          id: o.id,
          cells: [
            <strong>{o.id}</strong>,
            o.customer,
            o.table || "—",
            o.type,
            localTime(o.created),
            money(orderTotal(o)),
            <Badge>{orderPaymentLabel(o)}</Badge>,
            <Badge>{o.status}</Badge>,
            <div className="table-buttons">
              <button onClick={() => setSelected(o.id)}>View</button>
              {role === "Admin" && !o.pos &&
                !o.paid &&
                !o.billed &&
                ["Pending", "Confirmed"].includes(o.status) && (
                  <button onClick={() => setEdit(o)}>Edit</button>
                )}
            </div>,
          ],
        }))}
      />
      <div className="pager">
        <span>{results.length} orders</span>
        <button className="btn quiet" disabled={cur === 1} onClick={() => setPage(cur - 1)}>
          Previous
        </button>
        <span>
          {cur} / {pages}
        </span>
        <button className="btn quiet" disabled={cur === pages} onClick={() => setPage(cur + 1)}>
          Next
        </button>
      </div>
      {edit !== undefined && (
        <Modal
          title={edit ? "Edit order" : "Create customer order"}
          close={() => setEdit(undefined)}
        >
          <OrderEditor order={edit ?? undefined} save={save} />
        </Modal>
      )}
      {selected && <OrderDetails id={selected} close={() => setSelected("")} role={role} />}
    </>
  );
}

function Kitchen({ role }: { role: Role }) {
  const { orders, advance } = useApp();
  const [selected, setSelected] = useState("");
  const [clock, setClock] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setClock(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  const columns: [string, Status[]][] = [
    ["Pending", ["Pending", "Confirmed"]],
    ["Preparing", ["Preparing"]],
    ["Ready", ["Ready"]],
    ["Completed", ["Served", "Completed"]],
  ];
  return (
    <>
      <div className="kitchen-toolbar">
        <div className="live">
          <i />
          Live kitchen <span>· FoodSense</span>
        </div>
        <a className="btn quiet" href={role === "Chef" ? "#/chef/history" : "#/admin/orders"}>
          <Icon name="clock" /> Order History
        </a>
      </div>
      <div className="kanban">
        {columns.map(([title, list], i) => {
          const tickets = orders.filter((o) => list.includes(o.status));
          return (
            <section className={"kanban-col k" + i} key={title}>
              <header>
                <h3>
                  <i />
                  {title}
                </h3>
                <span>{tickets.length}</span>
              </header>
              {tickets.length === 0 && <p className="kanban-empty">No orders</p>}
              {tickets.map((o) => {
                const pos = asPos(o);
                const target = pos ? nextPosStatus(pos, role) : progress[progress.indexOf(o.status as (typeof progress)[number]) + 1];
                const canAdvance = target && (pos || i < 2 || role === "Admin");
                return (
                  <article className="kitchen-card" key={o.id}>
                    <div className="ticket-head">
                      <button onClick={() => setSelected(o.id)}>{o.id}</button>
                      <span>
                        <Icon name="clock" size={15} />
                        {Math.max(
                          0,
                          Math.floor((clock - new Date(o.created).getTime()) / 60000),
                        )}{" "}
                        min
                      </span>
                    </div>
                    <div className="table-label">{o.type}{o.table ? " · " + o.table : ""}</div>
                    {pos && <small>{o.branch}</small>}
                    <ul>
                      {o.lines.map((l) => (
                        <li key={l.key}>
                          {l.quantity} × {l.name}{pos && l.size ? " · " + l.size : ""}
                          {pos && (l.posBatch ?? 1) > Math.max(1, pos.pos.preparedThrough ?? 0) && <small>Added to ticket</small>}
                          {l.note && <small>{l.note}</small>}
                        </li>
                      ))}
                    </ul>
                    {o.note && <p>{o.note}</p>}
                    {canAdvance && target && (pos || nextAction[o.status]) ? (
                      <button className="btn solid" onClick={() => advance(o, target)}>
                        {pos ? actionLabel(target) : nextAction[o.status]}
                      </button>
                    ) : (
                      <button className="btn quiet" onClick={() => setSelected(o.id)}>
                        {o.status === "Ready" ? "Ready for Service" : "View Details"}
                      </button>
                    )}
                  </article>
                );
              })}
            </section>
          );
        })}
      </div>
      {selected && <OrderDetails id={selected} close={() => setSelected("")} role={role} />}
    </>
  );
}

function TablesFloor({ role }: { role: Role }) {
  const { orders, reservations, records, setOrders, tell } = useApp();
  const tables = configuredTables(records["table-records"]);
  const [order, setOrder] = useState("");
  const [create, setCreate] = useState("");
  const [area, setArea] = useState("All areas");
  const active = orders.filter((o) => o.table && (o.pos ? occupies(o) : !["Completed", "Cancelled"].includes(o.status)));
  const reservationsToday = reservations.filter(
    (r) => r.date === today() && r.status === "Confirmed",
  );
  return (
    <>
      <div className="workspace-toolbar">
        <select aria-label="Dining area" value={area} onChange={(e) => setArea(e.target.value)}>
          <option>All areas</option>
          {[...new Set(tables.map((t) => t.area))].map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <a className="btn quiet" href={role === "Waiter" ? "#/waiter/ready" : "#/admin/orders"}>
          View Orders <Icon name="arrow" size={16} />
        </a>
      </div>
      <div className="table-grid">
        {tables
          .filter((t) => area === "All areas" || t.area === area)
          .map((t) => {
            const current = active.find((o) => o.table === t.id);
            const reservation = reservationsToday.find((r) => r.table === t.id);
            const status =
              current?.status === "Ready"
                ? "Attention"
                : current
                  ? "Occupied"
                  : reservation
                    ? "Reserved"
                    : t.status || "Available";
            return (
              <article className={"restaurant-table floor-tile " + status.toLowerCase()} key={t.id}>
                <div className="row-between">
                  <Icon name="grid" size={24} />
                  <Badge>{status}</Badge>
                </div>
                <h3>{t.id}</h3>
                <p>
                  {t.seats} seats · {t.area}
                </p>
                <p>
                  {current
                    ? current.id + " · " + current.status
                    : reservation
                      ? reservation.time + " · " + reservation.name
                      : "No active order"}
                </p>
                {current ? (
                  <button className="btn quiet" onClick={() => setOrder(current.id)}>
                    View Order
                  </button>
                ) : (
                  <button
                    className="btn quiet"
                    disabled={status === "Unavailable"}
                    onClick={() => setCreate(t.id)}
                  >
                    Create Order
                  </button>
                )}
              </article>
            );
          })}
      </div>
      {order && <OrderDetails id={order} close={() => setOrder("")} role={role} />}
      {create && (
        <Modal title={"Create order · " + create} close={() => setCreate("")}>
          <OrderEditor
            table={create}
            save={(next) => {
              setOrders([next, ...orders]);
              tell("Order sent to the kitchen.");
              setCreate("");
              setOrder(next.id);
            }}
          />
        </Modal>
      )}
    </>
  );
}

function ReservationsManager() {
  const { reservations, setReservations, tell } = useApp();
  const [month, setMonth] = useState(() => new Date(today() + "T12:00"));
  const [day, setDay] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [occasion, setOccasion] = useState("");
  const [edit, setEdit] = useState<Reservation | null | undefined>();
  const [selected, setSelected] = useState<Reservation>();
  const [cancel, setCancel] = useState<Reservation>();
  const year = month.getFullYear();
  const m = month.getMonth();
  const first = (new Date(year, m, 1).getDay() + 6) % 7;
  const count = new Date(year, m + 1, 0).getDate();
  const prefix = year + "-" + String(m + 1).padStart(2, "0") + "-";
  const rows = reservations.filter(
    (r) =>
      (!day || r.date === day) &&
      (!status || r.status === status) &&
      (!occasion || r.occasion === occasion) &&
      [r.name, r.id, r.table, r.email, r.phone, r.occasion ?? ""].some((value) =>
        value.toLowerCase().includes(query.trim().toLowerCase()),
      ),
  );
  return (
    <>
      <div className="workspace-toolbar">
        <Search value={query} change={setQuery} placeholder="Search reservations..." />
        <select aria-label="Reservation status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {reservationStatuses.map((option) => <option key={option}>{option}</option>)}
        </select>
        <select aria-label="Reservation occasion" value={occasion} onChange={(e) => setOccasion(e.target.value)}>
          <option value="">All occasions</option>
          {reservationOccasions.map((option) => <option key={option}>{option}</option>)}
        </select>
        <button className="btn solid" onClick={() => setEdit(null)}>
          <Icon name="plus" /> New Reservation
        </button>
      </div>
      <div className="reservation-grid">
        <section className="card calendar-card">
          <SectionHead
            title={month.toLocaleDateString("en-PK", { year: "numeric", month: "long" })}
            caption="Reservation calendar"
            action={
              <div className="row-buttons">
                <button
                  className="btn quiet"
                  aria-label="Previous month"
                  onClick={() => {
                    setMonth(new Date(year, m - 1, 1));
                    setDay("");
                  }}
                >
                  ‹
                </button>
                <button
                  className="btn quiet"
                  aria-label="Next month"
                  onClick={() => {
                    setMonth(new Date(year, m + 1, 1));
                    setDay("");
                  }}
                >
                  ›
                </button>
              </div>
            }
          />
          <div className="week">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <b key={d}>{d}</b>
            ))}
            {Array.from({ length: first }, (_, i) => (
              <span key={"spacer" + i} />
            ))}
            {Array.from({ length: count }, (_, i) => {
              const date = prefix + String(i + 1).padStart(2, "0");
              const bookings = reservations.filter(
                (r) => r.date === date && r.status !== "Cancelled",
              ).length;
              return (
                <button
                  className={day === date ? "selected" : ""}
                  aria-label={date + " · " + bookings + " reservations"}
                  key={date}
                  onClick={() => setDay(day === date ? "" : date)}
                >
                  {i + 1}
                  {bookings > 0 && <i />}
                </button>
              );
            })}
          </div>
        </section>
        <section className="card upcoming">
          <SectionHead title="Upcoming reservations" caption="Confirmed bookings" />
          {reservations
            .filter((r) => r.date >= today() && r.status === "Confirmed")
            .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
            .slice(0, 5)
            .map((r) => (
              <div className="list-row" key={r.id}>
                <div>
                  <strong>{r.name}</strong>
                  <p>
                    {r.date} · {r.time} · {r.guests} guests
                  </p>
                </div>
                <Badge>{r.table}</Badge>
              </div>
            ))}
        </section>
      </div>
      {day && (
        <button className="btn quiet filter-reset" onClick={() => setDay("")}>
          Clear date · {day}
        </button>
      )}
      <TableView
        columns={["Reference", "Guest", "Date", "Time", "Guests", "Table", "Occasion", "Status", "Actions"]}
        rows={rows.map((r) => ({
          id: r.id,
          cells: [
            r.id,
            r.name,
            r.date,
            r.time,
            r.guests,
            r.table,
            r.occasion ?? "—",
            <Badge>{r.status}</Badge>,
            <div className="table-buttons">
              <button onClick={() => setSelected(r)}>View</button>
              <button onClick={() => setEdit(r)}>Edit</button>
              {!["Cancelled", "Completed"].includes(r.status) && (
                <button className="danger-text" onClick={() => setCancel(r)}>
                  Cancel
                </button>
              )}
            </div>,
          ],
        }))}
      />
      {edit !== undefined && (
        <Modal
          title={edit ? "Edit reservation" : "New reservation"}
          close={() => setEdit(undefined)}
        >
          <ReservationForm
            existing={edit ?? undefined}
            staff
            done={() => {
              setEdit(undefined);
              tell("Reservation saved.");
            }}
          />
        </Modal>
      )}
      {selected && (
        <Modal title={"Reservation " + selected.id} close={() => setSelected(undefined)}>
          <div className="stack">
            <dl className="detail-list">
              {[
                ["Guest", selected.name],
                ["Email", selected.email],
                ["Phone", selected.phone],
                ["Date", selected.date],
                ["Time", selected.time],
                ["Guests", selected.guests],
                ["Table", selected.table],
                ["Status", selected.status],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value || "—"}</dd>
                </div>
              ))}
            </dl>
            <ReservationPreferences reservation={selected} />
          </div>
        </Modal>
      )}
      {cancel && (
        <Modal title="Cancel reservation?" close={() => setCancel(undefined)}>
          <div className="stack">
            <p>
              Cancel {cancel.id} for {cancel.name}?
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
    </>
  );
}

function QRManager() {
  const { records } = useApp();
  const tables = configuredTables(records["table-records"]).filter(
    (table) => table.status !== "Unavailable",
  );
  const [selection, setSelection] = useState("");
  const table = tables.find((entry) => entry.id === selection)?.id ?? tables.at(-1)?.id ?? "";
  const route = table ? "#/qr/" + encodeURIComponent(table) : "";
  const url = route ? new URL(route, window.location.href).href : "";
  const [qr, setQr] = useState<{ url: string; image?: string; error?: boolean }>();
  const currentQr = qr?.url === url ? qr : undefined;
  const localAddress = ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
  useEffect(() => {
    if (!url) return;
    let active = true;
    void import("qrcode")
      .then(({ toDataURL }) => toDataURL(url, { width: 360 }))
      .then(
        (image) => { if (active) setQr({ url, image }); },
        () => { if (active) setQr({ url, error: true }); },
      );
    return () => { active = false; };
  }, [url]);

  return (
    <>
      <div className="workspace-toolbar">
        <label className="inline-field">
          Dining table
          <select value={table} onChange={(e) => setSelection(e.target.value)} disabled={!tables.length}>
            {!tables.length && <option value="">No available tables</option>}
            {tables.map((t) => (
              <option key={t.id}>{t.id}</option>
            ))}
          </select>
        </label>
        <button className="btn solid" onClick={() => window.print()} disabled={!currentQr?.image}>
          <Icon name="print" /> Print Table Card
        </button>
      </div>
      <div className="qr-layout">
        <section className="qr-poster print-target">
          <Logo />
          <p>FoodSense Gulberg</p>
          {currentQr?.image ? (
            <img className="table-qr" src={currentQr.image} alt={"Ordering QR code for " + table} />
          ) : (
            <p role="status">
              {currentQr?.error
                ? "The QR code could not be generated."
                : table
                  ? "Generating QR code…"
                  : "Add an available table to generate a card."}
            </p>
          )}
          <h2>Scan to Order</h2>
          {table && <span>Table {table.replace(/^T-/, "")}</span>}
          <small>No app installation required</small>
        </section>
        <section className="card panel stack">
          <h2>Table ordering</h2>
          <p>Scan the printed code to open the menu for the selected table.</p>
          {localAddress && (
            <p>For a phone to open the link, generate the card from the hosted or network address.</p>
          )}
          <ol className="timeline">
            {[
              "Confirm the assigned table",
              "Choose dishes and place the order",
              "Track preparation and service",
              "Receive the bill",
            ].map((x) => (
              <li className="reached" key={x}>
                <span>
                  <Icon name="check" size={14} />
                </span>
                <div>{x}</div>
              </li>
            ))}
          </ol>
          {table && (
            <a className="btn solid" href={route}>
              Preview Table Link <Icon name="arrow" />
            </a>
          )}
        </section>
      </div>
    </>
  );
}

function Billing({ paymentsOnly = false }: { paymentsOnly?: boolean }) {
  const { orders, setOrders, tell, go } = useApp();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All payments");
  const [invoice, setInvoice] = useState("");
  const [payment, setPayment] = useState<Order>();
  const eligible = orders.filter(
    (o) => o.billed || o.paid || ["Served", "Completed"].includes(o.status),
  );
  const results = eligible.filter(
    (o) =>
      [o.id, o.customer].some((v) => v.toLowerCase().includes(query.toLowerCase())) &&
      (status === "All payments" || o.paid === (status === "Paid")),
  );
  const paid = eligible.filter((o) => o.paid);
  const selected = orders.find((o) => o.id === invoice);
  return (
    <>
      <div className="kpi-grid">
        <KPI label="Recorded payments" value={paid.length} icon="card" />
        <KPI
          label="Paid revenue"
          value={money(paid.reduce((s, o) => s + orderTotal(o), 0))}
          icon="trend"
          tone="orange"
        />
        <KPI
          label="Unpaid orders"
          value={eligible.length - paid.length}
          icon="clock"
          tone="amber"
        />
        <KPI
          label="Issued invoices"
          value={eligible.filter((o) => o.billed).length}
          icon="box"
          tone="blue"
        />
      </div>
      <div className="workspace-toolbar">
        <Search value={query} change={setQuery} placeholder="Search invoices or customers..." />
        <select
          aria-label="Payment status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option>All payments</option>
          <option>Paid</option>
          <option>Unpaid</option>
        </select>
      </div>
      <TableView
        columns={["Invoice", "Order", "Customer", "Total", "Method", "Payment", "Actions"]}
        rows={results.map((o) => ({
          id: o.id,
          cells: [
            o.billed ? o.id.replace("FS", "INV") : "—",
            o.id,
            o.customer,
            money(orderTotal(o)),
            o.payment,
            <Badge>{orderPaymentLabel(o)}</Badge>,
            <div className="table-buttons">
              {o.pos ? (
                <button onClick={() => go("/admin/pos-orders?order=" + o.id)}>Open POS order</button>
              ) : o.billed ? (
                <button onClick={() => setInvoice(o.id)}>View Invoice</button>
              ) : (
                !paymentsOnly && (
                  <button
                    onClick={() => {
                      setOrders(
                        orders.map((item) => (item.id === o.id ? { ...item, billed: true } : item)),
                      );
                      setInvoice(o.id);
                      tell("Invoice generated.");
                    }}
                  >
                    Generate Invoice
                  </button>
                )
              )}
              {!o.pos && !o.paid && <button onClick={() => setPayment(o)}>Record Payment</button>}
            </div>,
          ],
        }))}
      />
      {selected && (
        <Modal title={"Invoice · " + selected.id} close={() => setInvoice("")}>
          <Invoice order={selected} />
        </Modal>
      )}
      {payment && (
        <Modal title="Record demo payment" close={() => setPayment(undefined)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              setOrders(
                orders.map((o) =>
                  o.id === payment.id
                    ? { ...o, billed: true, paid: true, payment: String(data.get("method")) }
                    : o,
                ),
              );
              setPayment(undefined);
              tell("Payment recorded.");
            }}
          >
            <p>
              {payment.id} · {money(orderTotal(payment))}
            </p>
            <label>
              Payment method
              <select name="method" defaultValue={payment.payment}>
                {paymentMethods.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <button className="btn solid">Confirm Payment</button>
          </form>
        </Modal>
      )}
    </>
  );
}

function Purchases() {
  const { records, setRecords, tell } = useApp();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState("");
  const [lines, setLines] = useState([{ item: "", quantity: 1, cost: 0 }]);
  const [error, setError] = useState("");
  const stock = getRows(records, "stock");
  const suppliers = getRows(records, "suppliers");
  const purchases = records.purchases ?? [];
  const found = purchases.find((p) => p.id === view);
  async function receive(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    if (lines.some((l) => !stock.some((s) => s.id === l.item) || l.quantity <= 0 || l.cost <= 0)) {
      setError("Choose a stock item and enter positive quantities and costs.");
      return;
    }
    const id = "PO-" + String(purchases.length + 101);
    const details = lines.map((l) => ({
      ...l,
      name: stock.find((s) => s.id === l.item)?.Item ?? "",
    }));
    const date = String(data.get("date"));
    const nextStock = stock.map((s) => ({
      ...s,
      Quantity: String(
        Number(s.Quantity) +
          lines.filter((l) => l.item === s.id).reduce((sum, l) => sum + l.quantity, 0),
      ),
    }));
    const movements = details.map((l) => ({
      id: crypto.randomUUID(),
      Item: l.name,
      Change: "+" + l.quantity,
      Unit: stock.find((s) => s.id === l.item)?.Unit ?? "",
      Reference: id,
      Date: date,
    }));
    const saved = await setRecords({
      ...records,
      stock: nextStock,
      purchases: [
        {
          id,
          Supplier: String(data.get("supplier")),
          Date: date,
          Total: String(lines.reduce((sum, l) => sum + l.quantity * l.cost, 0)),
          Status: "Received",
          Items: JSON.stringify(details),
        },
        ...purchases,
      ],
      movements: [...movements, ...getRows(records, "movements")],
    });
    if (saved === false) return;
    setOpen(false);
    tell("Purchase received and stock updated.");
  }
  return (
    <>
      <div className="workspace-toolbar">
        <a className="btn quiet" href="#/admin/movements">
          View Stock History
        </a>
        <button
          className="btn solid"
          onClick={() => {
            setLines([{ item: stock[0]?.id ?? "", quantity: 1, cost: 0 }]);
            setError("");
            setOpen(true);
          }}
        >
          <Icon name="plus" /> Add Purchase
        </button>
      </div>
      <TableView
        columns={["Purchase", "Supplier", "Date", "Total", "Status", "Actions"]}
        rows={purchases.map((p) => ({
          id: p.id,
          cells: [
            p.id,
            p.Supplier,
            p.Date,
            money(Number(p.Total)),
            <Badge>{p.Status}</Badge>,
            <div className="table-buttons">
              <button onClick={() => setView(p.id)}>View</button>
            </div>,
          ],
        }))}
      />
      {open && (
        <Modal title="Receive purchase" close={() => setOpen(false)}>
          <form className="stack" onSubmit={receive}>
            <div className="field-grid">
              <label>
                Supplier
                <select name="supplier" required>
                  <option value="">Choose a supplier</option>
                  {suppliers.map((s) => (
                    <option key={s.id}>{s.Name}</option>
                  ))}
                </select>
              </label>
              <label>
                Received on
                <input name="date" type="date" required defaultValue={today()} />
              </label>
            </div>
            {lines.map((line, i) => (
              <div className="field-grid" key={i}>
                <label>
                  Stock item
                  <select
                    value={line.item}
                    onChange={(e) =>
                      setLines(lines.map((l, j) => (j === i ? { ...l, item: e.target.value } : l)))
                    }
                  >
                    {stock.map((s) => (
                      <option value={s.id} key={s.id}>
                        {s.Item} · {s.Unit}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Quantity
                  <input
                    type="number"
                    min=".01"
                    step="any"
                    required
                    value={line.quantity || ""}
                    onChange={(e) =>
                      setLines(
                        lines.map((l, j) =>
                          j === i ? { ...l, quantity: Number(e.target.value) } : l,
                        ),
                      )
                    }
                  />
                </label>
                <label>
                  Unit cost (PKR)
                  <input
                    type="number"
                    min="1"
                    required
                    value={line.cost || ""}
                    onChange={(e) =>
                      setLines(
                        lines.map((l, j) => (j === i ? { ...l, cost: Number(e.target.value) } : l)),
                      )
                    }
                  />
                </label>
                <button
                  type="button"
                  className="btn quiet align-end"
                  disabled={lines.length === 1}
                  onClick={() => setLines(lines.filter((_, j) => j !== i))}
                >
                  Remove
                </button>
              </div>
            ))}
            <button
              type="button"
              className="btn quiet align-start"
              onClick={() =>
                setLines([...lines, { item: stock[0]?.id ?? "", quantity: 1, cost: 0 }])
              }
            >
              Add Purchase Item
            </button>
            {error && <p className="form-error">{error}</p>}
            <button className="btn solid">Receive & Update Stock</button>
          </form>
        </Modal>
      )}
      {found && (
        <Modal title={found.id} close={() => setView("")}>
          <div className="stack">
            <p>
              {found.Supplier} · {found.Date} · {money(Number(found.Total))}
            </p>
            {(JSON.parse(found.Items) as { name: string; quantity: number; cost: number }[]).map(
              (l, i) => (
                <div className="list-row" key={i}>
                  <strong>{l.name}</strong>
                  <span>
                    {l.quantity} × {money(l.cost)}
                  </span>
                </div>
              ),
            )}
          </div>
        </Modal>
      )}
    </>
  );
}

function LowStock() {
  const { records } = useApp();
  return (
    <TableView
      columns={["Item", "Branch", "Available", "Minimum", "Supplier", "Status"]}
      rows={getRows(records, "stock")
        .filter((r) => Number(r.Quantity) < Number(r.Minimum))
        .map((r) => ({
          id: r.id,
          cells: [
            r.Item,
            r.Branch,
            r.Quantity + " " + r.Unit,
            r.Minimum + " " + r.Unit,
            r.Supplier,
            <Badge>Low stock</Badge>,
          ],
        }))}
      empty="No low stock alerts"
    />
  );
}

function Reports() {
  const { orders, reservations, records } = useApp();
  const [branch, setBranch] = useState("All branches");
  const [view, setView] = useState("Sales overview");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const valid = (date: string) => (!start || date >= start) && (!end || date <= end);
  const entries = orders.filter(
    (o) =>
      o.status !== "Cancelled" &&
      (branch === "All branches" || o.branch === branch) &&
      valid(restaurantDay(o.created)),
  );
  const paid = entries.filter((o) => o.paid);
  const revenue = paid.reduce((s, o) => s + orderTotal(o), 0);
  const people = new Set(entries.map((o) => o.email || o.customer)).size;
  const month = view === "Monthly revenue";
  const daily = Object.entries(
    paid.reduce<Record<string, number>>((s, o) => {
      const key = restaurantDay(o.created).slice(0, month ? 7 : 10);
      s[key] = (s[key] ?? 0) + orderTotal(o);
      return s;
    }, {}),
  )
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([label, amount]) => ({ label, amount }));
  const best = Object.entries(
    entries
      .flatMap((o) => o.lines)
      .reduce<Record<string, number>>((s, l) => {
        s[l.name] = (s[l.name] ?? 0) + l.quantity;
        return s;
      }, {}),
  ).sort((a, b) => b[1] - a[1]);
  let table: (string | number)[][] = [
    ["Order", "Customer", "Branch", "Channel", "Total (PKR)", "Paid", "Status"],
    ...entries.map((o) => [
      o.id,
      o.customer,
      o.branch,
      o.type,
      orderTotal(o),
      o.paid ? "Yes" : "No",
      o.status,
    ]),
  ];
  if (month || view === "Daily sales")
    table = [["Period", "Revenue (PKR)"], ...daily.map((d) => [d.label, d.amount])];
  if (view === "Best-selling dishes") table = [["Dish", "Servings ordered"], ...best];
  if (view === "Order type analysis")
    table = [
      ["Channel", "Orders"],
      ...["Dine-in", "Takeaway", "Delivery"].map((type) => [
        type,
        entries.filter((o) => o.type === type).length,
      ]),
    ];
  if (view === "Inventory report")
    table = [
      ["Item", "Branch", "Quantity", "Minimum"],
      ...getRows(records, "stock")
        .filter((r) => branch === "All branches" || r.Branch === branch)
        .map((r) => [r.Item, r.Branch, r.Quantity + " " + r.Unit, r.Minimum]),
    ];
  if (view === "Reservations report")
    table = [
      ["Reference", "Date", "Guests", "Table", "Status"],
      ...reservations
        .filter((r) => valid(r.date) && (branch === "All branches" || branch === branches[0]))
        .map((r) => [r.id, r.date, r.guests, r.table, r.status]),
    ];
  if (view === "Attendance report")
    table = [
      ["Employee", "Date", "Check in", "Check out", "Status"],
      ...getRows(records, "attendance")
        .filter(
          (r) =>
            valid(r.Date) &&
            (branch === "All branches" ||
              getRows(records, "staff").some(
                (s) => s["Full name"] === r.Employee && s.Branch === branch,
              )),
        )
        .map((r) => [r.Employee, r.Date, r["Check in"], r["Check out"], r.Status]),
    ];
  if (view === "Customer report")
    table = [
      ["Customer", "Orders", "Order value (PKR)"],
      ...[...new Set(entries.map((o) => o.customer))].map((name) => [
        name,
        entries.filter((o) => o.customer === name).length,
        entries.filter((o) => o.customer === name).reduce((s, o) => s + orderTotal(o), 0),
      ]),
    ];
  const metric = [
    "Sales overview",
    "Daily sales",
    "Monthly revenue",
    "Best-selling dishes",
    "Order type analysis",
  ].includes(view);
  return (
    <>
      <div className="workspace-toolbar report-toolbar">
        <label className="inline-field">
          Report
          <select value={view} onChange={(e) => setView(e.target.value)}>
            {[
              "Sales overview",
              "Daily sales",
              "Monthly revenue",
              "Best-selling dishes",
              "Order type analysis",
              "Inventory report",
              "Reservations report",
              "Attendance report",
              "Customer report",
            ].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label className="inline-field">
          From
          <input
            type="date"
            value={start}
            max={end || undefined}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
        <label className="inline-field">
          To
          <input
            type="date"
            value={end}
            min={start || undefined}
            onChange={(e) => setEnd(e.target.value)}
          />
        </label>
        <label className="inline-field">
          Branch
          <select value={branch} onChange={(e) => setBranch(e.target.value)}>
            {["All branches", ...branches].map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </label>
        <button className="btn quiet" onClick={() => downloadCSV("foodsense-report.csv", table)}>
          <Icon name="download" /> Export CSV
        </button>
        <button className="btn quiet" onClick={() => window.print()}>
          <Icon name="print" /> Print Report
        </button>
      </div>
      <div className="report-sheet print-target">
        <h2>{view}</h2>
        {metric && (
          <>
            <div className="kpi-grid">
              <KPI label="Paid revenue" value={money(revenue)} icon="trend" />
              <KPI label="Orders" value={entries.length} icon="bag" tone="orange" />
              <KPI
                label="Average paid order"
                value={money(paid.length ? revenue / paid.length : 0)}
                icon="card"
                tone="blue"
              />
              <KPI label="Customers served" value={people} icon="users" tone="amber" />
            </div>
            <div className="dash-grid">
              <SalesChart
                title={
                  view === "Best-selling dishes"
                    ? "Best-selling dishes"
                    : month
                      ? "Monthly revenue"
                      : "Daily sales"
                }
                caption={view === "Best-selling dishes" ? "Servings ordered" : undefined}
                values={
                  view === "Best-selling dishes"
                    ? best.slice(0, 8).map(([label, amount]) => ({ label, amount }))
                    : daily
                }
                bars={month || view === "Best-selling dishes"}
              />
              <ChannelChart orders={entries} />
            </div>
          </>
        )}
        <TableView
          columns={table[0].map(String)}
          rows={table.slice(1).map((cells, i) => ({ id: String(i), cells }))}
        />
      </div>
    </>
  );
}

function PeopleData({ kind }: { kind: string }) {
  const { accounts, setAccounts, orders, reservations, reviews, tell, account } = useApp();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");
  const matches = (s: string) => s.toLowerCase().includes(query.toLowerCase());
  const guests = [
    ...new Map(
      [
        ...orders.map((o) => ({ name: o.customer, email: o.email })),
        ...accounts
          .filter((a) => a.roles.includes("Customer"))
          .map((a) => ({ name: a.name, email: a.email })),
      ].map((p) => [p.email || p.name, p]),
    ).values(),
  ];
  const target = accounts.find((a) => a.email === selected);
  const guest = guests.find((g) => (g.email || g.name) === selected);
  const ordersFor = (person: { email: string; name: string }) =>
    orders.filter((o) => (person.email ? o.email === person.email : o.customer === person.name));
  return (
    <>
      <div className="workspace-toolbar">
        <Search value={query} change={setQuery} placeholder={"Search " + kind + "..."} />
      </div>
      {kind === "users" && (
        <TableView
          columns={["Name", "Email", "Assigned roles", "Actions"]}
          rows={accounts
            .filter((a) => matches(a.name + a.email))
            .map((a) => ({
              id: a.email,
              cells: [
                a.name,
                a.email,
                a.roles.join(", "),
                <div className="table-buttons">
                  <button
                    disabled={account?.email === a.email}
                    onClick={() => setSelected(a.email)}
                  >
                    Manage Roles
                  </button>
                </div>,
              ],
            }))}
        />
      )}
      {kind === "customers" && (
        <TableView
          columns={["Customer", "Email", "Orders", "Order value", "Actions"]}
          rows={guests
            .filter((g) => matches(g.name + g.email))
            .map((g) => {
              const list = ordersFor(g);
              return {
                id: g.email || g.name,
                cells: [
                  g.name,
                  g.email || "—",
                  list.length,
                  money(list.reduce((s, o) => s + orderTotal(o), 0)),
                  <div className="table-buttons">
                    <button onClick={() => setSelected(g.email || g.name)}>View</button>
                  </div>,
                ],
              };
            })}
        />
      )}
      {kind === "reviews" && (
        <TableView
          columns={["Customer", "Order", "Rating", "Review"]}
          rows={reviews
            .filter((r) => matches(r.name + r.text))
            .map((r) => ({
              id: r.id,
              cells: [
                r.name,
                r.order || "—",
                r.rating + "/5",
                <span className="allow-wrap">{r.text}</span>,
              ],
            }))}
        />
      )}
      {kind === "users" && target && (
        <Modal title={"Roles · " + target.name} close={() => setSelected("")}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const roles = new FormData(e.currentTarget).getAll("role") as Role[];
              setAccounts(
                accounts.map((a) =>
                  a.email === target.email
                    ? { ...a, roles: roles.length ? roles : ["Customer"] }
                    : a,
                ),
              );
              setSelected("");
              tell("Role assignment saved.");
            }}
          >
            <p>{target.email}</p>
            {(["Customer", "Admin", "Manager", "Cashier", "Chef", "Waiter"] as const).map((r) => (
              <label className="check-field" key={r}>
                <input
                  type="checkbox"
                  name="role"
                  value={r}
                  defaultChecked={target.roles.includes(r)}
                />{" "}
                {r}
              </label>
            ))}
            <button className="btn solid">Save Roles</button>
          </form>
        </Modal>
      )}
      {kind === "customers" && guest && (
        <Modal title={guest.name} close={() => setSelected("")}>
          <div className="stack">
            <p>{guest.email || "Guest checkout"}</p>
            <h3>Orders</h3>
            {ordersFor(guest).map((o) => (
              <div className="list-row" key={o.id}>
                <b>{o.id}</b>
                <span>{money(orderTotal(o))}</span>
                <Badge>{o.status}</Badge>
              </div>
            ))}
            <h3>Reservations</h3>
            {reservations
              .filter((r) => guest.email && r.email === guest.email)
              .map((r) => (
                <p key={r.id}>
                  {r.id} · {r.date} · {r.status}
                </p>
              ))}
            <h3>Reviews</h3>
            {reviews
              .filter((r) => guest.email && r.email === guest.email)
              .map((r) => (
                <p key={r.id}>
                  {r.rating}/5 · {r.text}
                </p>
              ))}
          </div>
        </Modal>
      )}
    </>
  );
}

function ApiOverview() {
  const endpoints = [
    ["GET", "/api/menu", "List dishes and pricing"],
    ["GET", "/api/menu/{id}", "Read a dish and available sizes"],
    ["POST", "/api/orders", "Create a customer order"],
    ["GET", "/api/orders/{id}", "Read an order"],
    ["PUT", "/api/orders/{id}", "Update an order"],
    ["DELETE", "/api/cart/{id}", "Remove a cart"],
    ["POST", "/api/reservations", "Book a table"],
    ["GET", "/api/inventory", "Read stock levels"],
    ["GET", "/api/sales", "Read sales aggregates"],
    ["GET", "/api/recommendations", "Read popular dishes"],
  ];
  return (
    <>
      <div className="notice">
        <Icon name="globe" /> API contract preview{" "}
        <a
          href={
            ((import.meta.env.VITE_API_URL as string | undefined) || "").replace(/\/$/, "") +
            "/docs"
          }
          target="_blank"
          rel="noreferrer"
        >
          Open Swagger UI
        </a>
      </div>
      <TableView
        columns={["Method", "Endpoint", "Description", "Service status"]}
        rows={endpoints.map(([method, url, description]) => ({
          id: method + url,
          cells: [
            <strong>{method}</strong>,
            <code>{url}</code>,
            description,
            <Badge>Prototype</Badge>,
          ],
        }))}
      />
    </>
  );
}

function ActiveCart() {
  const { cart, table } = useApp();
  return (
    <>
      <p className="notice">Cart preview for this browser {table ? "· " + table : ""}</p>
      <TableView
        columns={["Dish", "Serving size", "Quantity", "Unit price", "Notes"]}
        rows={cart.map((line) => ({
          id: line.key,
          cells: [line.name, line.size, line.quantity, money(line.price), line.note || "—"],
        }))}
        empty="No items in the active cart"
      />
    </>
  );
}

function CouponUsage() {
  const { orders } = useApp();
  return (
    <TableView
      columns={["Order", "Coupon", "Customer", "Discount", "Date"]}
      rows={orders
        .filter((o) => o.coupon)
        .map((o) => ({
          id: o.id,
          cells: [
            o.id,
            o.coupon,
            o.customer,
            money(totals(o.lines, o.discount, o.tax).saving),
            localTime(o.created),
          ],
        }))}
    />
  );
}

export function Workspace({
  role,
  section,
}: {
  role: WorkspaceRole;
  section: string;
}) {
  const { account, orders, records, go, signOut } = useApp();
  const [sidebar, setSidebar] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [groups, setGroups] = useState(() =>
    role === "Admin"
      ? adminNav
          .filter(
            (group) =>
              group.label !== "Workspace" && !group.items.some(([, key]) => key === section),
          )
          .map((group) => group.label)
      : [],
  );
  const [query, setQuery] = useState("");
  const [activeDrop, setActiveDrop] = useState<"alerts" | "profile" | "">("");
  const nav = role === "Admin" ? adminNav : limitedNav[role];
  const items = nav.flatMap((g) => g.items);
  const rolePath = "/" + role.toLowerCase();
  const item = items.find(([, key]) => key === section);
  const title = section === "profile" ? "Account settings" : (item?.[0] ?? "Page not found");
  const found = items.filter(([label]) => label.toLowerCase().includes(query.trim().toLowerCase()));
  const pending = orders.filter((o) => o.status === "Pending").length;
  const unread =
    role === "Admin" ? getRows(records, "notifications").filter((n) => n.Status === "Unread") : [];

  useEffect(() => {
    if (role !== "Admin") return;
    const activeGroup = adminNav.find((group) => group.items.some(([, key]) => key === section));
    if (activeGroup) {
      setGroups((closed) =>
        closed.includes(activeGroup.label)
          ? closed.filter((label) => label !== activeGroup.label)
          : closed,
      );
    }
  }, [role, section]);

  function navigate(path: string) {
    go(path);
    setSidebar(false);
    setActiveDrop("");
    setQuery("");
  }
  function content() {
    if (section === "profile") return <Profile />;
    if (!item)
      return (
        <Empty title="This workspace page is unavailable" text="Choose a page from the sidebar." />
      );
    switch (section) {
      case "dashboard":
        return <Dashboard />;
      case "pos":
        return <Terminal />;
      case "pos-orders":
        return <PosOrders />;
      case "pos-register":
        return <PosRegister />;
      case "pos-reports":
        return <PosReports />;
      case "menu":
        return <MenuManager readOnly={role === "Chef"} />;
      case "kitchen":
        return <Kitchen role={role} />;
      case "orders":
        return <OrdersManager role={role} filter={role === "Waiter" ? "Active" : "All orders"} />;
      case "create-order":
        return <OrdersManager role={role} create />;
      case "ready":
      case "served":
      case "history":
        return <OrdersManager role={role} filter={section[0].toUpperCase() + section.slice(1)} />;
      case "tables":
        return <TablesFloor role={role} />;
      case "reservations":
        return <ReservationsManager />;
      case "qr":
        return <QRManager />;
      case "billing":
      case "payments":
        return <Billing paymentsOnly={section === "payments"} />;
      case "purchases":
        return <Purchases />;
      case "low-stock":
        return <LowStock />;
      case "reports":
        return <Reports />;
      case "customers":
      case "reviews":
      case "users":
        return <PeopleData kind={section} />;
      case "api":
        return <ApiOverview />;
      case "coupon-usage":
        return <CouponUsage />;
      case "active-cart":
        return <ActiveCart />;
      default:
        return <RecordManager resourceKey={section} />;
    }
  }
  return (
    <div className={"app-shell workspace " + (collapsed ? "sidebar-collapsed" : "")}>
      <button
        className={"side-scrim " + (sidebar ? "visible" : "")}
        aria-label="Close sidebar"
        onClick={() => setSidebar(false)}
      />
      <aside className={"sidebar " + (sidebar ? "open" : "")}>
        <div className="side-head">
          <a href="#/" aria-label="FoodSense home">
            <Logo />
          </a>
          <button
            className="desktop-collapse"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed(!collapsed)}
          >
            <Icon name="menu" size={19} />
          </button>
          <button
            className="mobile-close"
            aria-label="Close sidebar"
            onClick={() => setSidebar(false)}
          >
            <Icon name="close" />
          </button>
        </div>
        <div className="branch">
          <span>FG</span>
          <div>
            <strong>FoodSense Gulberg</strong>
            <small>{role} workspace</small>
          </div>
          <Icon name="pin" size={15} />
        </div>
        <nav className="workspace-nav" aria-label={role + " navigation"}>
          {nav.map((g) => (
            <div className="nav-group" key={g.label}>
              <button
                className="group-toggle"
                aria-expanded={!groups.includes(g.label)}
                onClick={() =>
                  setGroups(
                    groups.includes(g.label)
                      ? groups.filter((old) => old !== g.label)
                      : [...groups, g.label],
                  )
                }
              >
                {g.label}
                <Icon name="chevron" size={13} />
              </button>
              {(collapsed || !groups.includes(g.label)) &&
                g.items.map(([label, key, icon]) => (
                  <button
                    key={key}
                    title={label}
                    aria-current={section === key ? "page" : undefined}
                    aria-label={label}
                    className={"side-link " + (section === key ? "active" : "")}
                    onClick={() => navigate(rolePath + "/" + key)}
                  >
                    <Icon name={icon} size={18} />
                    <span>{label}</span>
                    {key === "orders" && pending > 0 && <b>{pending}</b>}
                  </button>
                ))}
            </div>
          ))}
        </nav>
        <div className="side-bottom">
          <button onClick={() => navigate("/")} title="Restaurant site">
            <Icon name="globe" />
            <span>Restaurant site</span>
          </button>
          <button onClick={signOut} title="Log out">
            <Icon name="logout" />
            <span>Log out</span>
          </button>
        </div>
      </aside>
      <div className="app-main">
        <header className="topbar">
          <button className="hamburger" aria-label="Open sidebar" onClick={() => setSidebar(true)}>
            <Icon name="menu" />
          </button>
          <div className="top-search">
            <Search
              value={query}
              change={(v) => {
                setQuery(v);
                setActiveDrop("");
              }}
              placeholder="Search workspace pages..."
            />
            {query.trim() && (
              <div className="drop-panel search-results">
                {found.length ? (
                  found.slice(0, 8).map(([label, key, icon]) => (
                    <button key={key} onClick={() => navigate(rolePath + "/" + key)}>
                      <Icon name={icon} />
                      {label}
                    </button>
                  ))
                ) : (
                  <p>No matching pages</p>
                )}
              </div>
            )}
          </div>
          <div className="top-actions">
            <button className="btn quiet site-shortcut" onClick={() => navigate("/")}>
              <Icon name="globe" size={17} /> View Restaurant
            </button>
            <div className="drop-anchor">
              <button
                className="icon-btn"
                aria-label="Notifications"
                aria-expanded={activeDrop === "alerts"}
                onClick={() => {
                  setActiveDrop(activeDrop === "alerts" ? "" : "alerts");
                  setQuery("");
                }}
              >
                <Icon name="bell" />
                {(unread.length > 0 || pending > 0) && <i />}
              </button>
              {activeDrop === "alerts" && (
                <div className="drop-panel">
                  <strong>Notifications</strong>
                  {unread.map((n) => (
                    <button key={n.id} onClick={() => navigate("/admin/notifications")}>
                      <Icon name="bell" />
                      {n.Title}
                    </button>
                  ))}
                  {pending > 0 && (
                    <button
                      onClick={() =>
                        navigate(rolePath + "/" + (role === "Chef" ? "kitchen" : role === "Cashier" || role === "Manager" ? "pos-orders" : "orders"))
                      }
                    >
                      {pending} pending {pending === 1 ? "order" : "orders"}
                    </button>
                  )}
                  {!unread.length && !pending && <p>You’re all caught up.</p>}
                </div>
              )}
            </div>
            <div className="drop-anchor">
              <button
                className="user"
                aria-label="Account menu"
                aria-expanded={activeDrop === "profile"}
                onClick={() => {
                  setActiveDrop(activeDrop === "profile" ? "" : "profile");
                  setQuery("");
                }}
              >
                <span>
                  {account?.name
                    .split(" ")
                    .slice(0, 2)
                    .map((w) => w[0])
                    .join("")}
                </span>
                <div>
                  <strong>{account?.name}</strong>
                  <small>{role}</small>
                </div>
                <Icon name="chevron" size={14} />
              </button>
              {activeDrop === "profile" && (
                <div className="drop-panel">
                  <button onClick={() => navigate(rolePath + "/profile")}>
                    <Icon name="users" /> My Profile
                  </button>
                  <button onClick={signOut}>
                    <Icon name="logout" /> Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="content">
          <div className="page-head">
            <div>
              <div className="crumb">
                FoodSense <span>/</span> {role} <span>/</span> {title}
              </div>
              <h1>{title}</h1>
              {subtitles[section] && <p>{subtitles[section]}</p>}
            </div>
          </div>
          <Suspense key={section} fallback={<p role="status">Loading workspace…</p>}>{content()}</Suspense>
        </main>
      </div>
    </div>
  );
}
