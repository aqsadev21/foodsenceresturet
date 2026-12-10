import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { branches, categories, today } from "./data";
import { useApp } from "./store";
import type { RecordRow } from "./store";
import { Badge, Empty, Icon, Modal } from "./ui";
import type { IconName } from "./ui";

export type Field = { name: string; options?: string[]; type?: string; optional?: boolean };
export type Resource = {
  title: string;
  singular: string;
  icon: IconName;
  fields: Field[];
  samples?: string[][];
  readonly?: boolean;
  preserve?: boolean;
  note?: string;
};
const fields = (...names: string[]) => names.map((name) => ({ name }));
const number = (name: string): Field => ({ name, type: "number" });
const select = (name: string, ...options: string[]): Field => ({ name, options });
const branch = select("Branch", ...branches);
const active = select("Status", "Active", "Inactive");
const date = (name: string): Field => ({ name, type: "date" });
const categoryDescriptions: Record<string, string> = {
  BBQ: "Flame-grilled house favorites",
  Rice: "Biryani and rice dishes",
  Burgers: "Grilled burgers",
  Pizza: "Oven-baked pizza",
  Karahi: "Traditional karahi",
  Snacks: "Small plates and starters",
  "Fried Items": "Crispy fried dishes and sides",
  Desserts: "Sweet dishes, cakes and ice cream",
  Beverages: "Hot and chilled drinks",
  "Chinese Food": "Chinese dishes and starters",
  "Chinese Drinks": "Chinese teas and cold drinks",
};
const resource = (
  title: string,
  singular: string,
  icon: IconName,
  fields: Field[],
  samples?: string[][],
  extra: Partial<Resource> = {},
): Resource => ({ title, singular, icon, fields, samples, ...extra });

export const registry: Record<string, Resource> = {
  restaurants: resource(
    "Restaurants",
    "Restaurant",
    "chef",
    [...fields("Name", "Address", "Phone"), active],
    [["FoodSense", "Main Boulevard, Gulberg III, Lahore", "042 3575 5321", "Active"]],
  ),
  branches: resource(
    "Branches",
    "Branch",
    "pin",
    [...fields("Name", "Address", "Phone"), active],
    [
      ["Gulberg, Lahore", "Main Boulevard, Gulberg III", "042 3575 5321", "Active"],
      ["DHA, Lahore", "Phase 5 Commercial Area", "042 3575 5322", "Active"],
    ],
  ),
  categories: resource(
    "Food categories",
    "Category",
    "grid",
    [...fields("Name", "Description"), active],
    categories.map((name) => [name, categoryDescriptions[name] ?? "", "Active"]),
  ),
  sizes: resource(
    "Food sizes",
    "Size",
    "grid",
    [...fields("Name", "Description"), active],
    [
      ["Single serving", "One serving", "Active"],
      ["Medium", "Medium pizza", "Active"],
      ["Large", "Large pizza", "Active"],
      ["Half", "Half karahi", "Active"],
      ["Full", "Full karahi", "Active"],
    ],
  ),
  ingredients: resource(
    "Ingredients",
    "Ingredient",
    "box",
    [...fields("Name", "Category"), select("Unit", "kg", "L", "pcs"), active],
    [
      ["Chicken breast", "Meat", "kg", "Active"],
      ["Basmati rice", "Grains", "kg", "Active"],
      ["Mozzarella", "Dairy", "kg", "Active"],
    ],
  ),
  stock: resource(
    "Inventory",
    "Stock item",
    "box",
    [
      ...fields("Item", "Ingredient"),
      branch,
      number("Quantity"),
      select("Unit", "kg", "L", "pcs"),
      number("Minimum"),
      ...fields("Supplier"),
    ],
    [
      ["Chicken breast", "Chicken breast", branches[0], "25", "kg", "8", "Punjab Poultry"],
      ["Basmati rice", "Basmati rice", branches[0], "50", "kg", "10", "Al Noor Foods"],
      ["Mozzarella", "Mozzarella", branches[0], "4", "kg", "6", "Fresh Farms"],
      ["Tomatoes", "Tomatoes", branches[0], "3", "kg", "5", "Sabzi Mandi"],
    ],
  ),
  suppliers: resource(
    "Suppliers",
    "Supplier",
    "users",
    [...fields("Name", "Contact", "Phone", "Address"), active],
    [
      ["Punjab Poultry", "Asif Ahmed", "0300 555 0112", "Lahore", "Active"],
      ["Al Noor Foods", "Saima Ali", "0300 555 0113", "Lahore", "Active"],
      ["Fresh Farms", "Bilal Khan", "0300 555 0114", "Lahore", "Active"],
    ],
  ),
  units: resource("Measurement units", "Unit", "box", fields("Name", "Symbol"), [
    ["Kilograms", "kg"],
    ["Liters", "L"],
    ["Pieces", "pcs"],
  ]),
  movements: resource(
    "Stock movement history",
    "Movement",
    "clock",
    [...fields("Item", "Change", "Unit", "Reference"), date("Date")],
    [],
    { readonly: true, note: "Purchase receipts and POS stock changes appear here." },
  ),
  staff: resource(
    "Staff management",
    "Employee",
    "users",
    [
      ...fields("Full name"),
      { name: "Email", type: "email" },
      ...fields("Phone"),
      select("Assigned role", "Chef", "Waiter", "Manager", "Cashier"),
      ...fields("Department"),
      branch,
      select("Shift", "Morning", "Evening", "Full day"),
      date("Joining date"),
      select("Status", "Active", "On leave", "Inactive"),
    ],
    [
      [
        "Ahmed Ali",
        "chef@foodsense.demo",
        "0300 555 0181",
        "Chef",
        "Kitchen",
        branches[0],
        "Morning",
        "2025-01-15",
        "Active",
      ],
      [
        "Raza Khan",
        "waiter@foodsense.demo",
        "0300 555 0182",
        "Waiter",
        "Service",
        branches[0],
        "Evening",
        "2025-01-18",
        "Active",
      ],
      [
        "Sana Malik",
        "sana@foodsense.example",
        "0300 555 0183",
        "Cashier",
        "Front desk",
        branches[0],
        "Morning",
        "2025-01-21",
        "Active",
      ],
    ],
  ),
  departments: resource(
    "Departments",
    "Department",
    "users",
    [...fields("Name", "Lead", "Description"), active],
    [
      ["Kitchen", "Ahmed Ali", "Food preparation", "Active"],
      ["Service", "Raza Khan", "Dining room service", "Active"],
    ],
  ),
  shifts: resource(
    "Work shifts",
    "Shift",
    "clock",
    [...fields("Name"), { name: "Start", type: "time" }, { name: "End", type: "time" }, branch],
    [
      ["Morning", "10:00", "18:00", branches[0]],
      ["Evening", "15:00", "23:00", branches[0]],
    ],
  ),
  attendance: resource(
    "Attendance",
    "Attendance record",
    "calendar",
    [
      ...fields("Employee"),
      date("Date"),
      { name: "Check in", type: "time" },
      { name: "Check out", type: "time", optional: true },
      select("Status", "Present", "Absent", "On leave"),
    ],
    [
      ["Ahmed Ali", today(), "10:00", "", "Present"],
      ["Raza Khan", today(), "15:00", "", "Present"],
    ],
    { preserve: true },
  ),
  areas: resource(
    "Dining areas",
    "Dining area",
    "grid",
    [...fields("Name"), branch, number("Seats"), active],
    [
      ["Main dining", branches[0], "28", "Active"],
      ["Terrace", branches[0], "8", "Active"],
    ],
  ),
  "table-records": resource(
    "Dining tables",
    "Dining table",
    "grid",
    [
      ...fields("Table number"),
      select("Dining area", "Main dining", "Terrace"),
      number("Seats"),
      select("Status", "Available", "Reserved", "Occupied", "Attention", "Unavailable"),
    ],
    Array.from({ length: 8 }, (_, i) => [
      "T-0" + (i + 1),
      i >= 6 ? "Terrace" : "Main dining",
      String([4, 2, 6, 4, 8, 4, 2, 6][i]),
      "Available",
    ]),
  ),
  "payment-methods": resource(
    "Payment methods",
    "Payment method",
    "card",
    [...fields("Name", "Description"), active],
    [
      ["Cash at counter", "Collected in restaurant", "Active"],
      ["Demo card", "Simulated card payment", "Active"],
      ["Demo mobile wallet", "Simulated wallet payment", "Active"],
    ],
  ),
  discounts: resource(
    "Discounts",
    "Discount",
    "card",
    [...fields("Name"), number("Percent"), date("Starts"), date("Ends"), active],
    [["Lunch special", "10", "2026-01-01", "2026-12-31", "Active"]],
  ),
  coupons: resource(
    "Coupons",
    "Coupon",
    "card",
    [...fields("Code"), number("Discount"), active],
    [["WELCOME10", "10", "Active"]],
  ),
  taxes: resource(
    "Tax settings",
    "Tax rule",
    "settings",
    [...fields("Name"), number("Rate"), active],
    [["Restaurant sales tax", "10", "Active"]],
    { preserve: true },
  ),
  "pos-settings": resource(
    "POS settings", "POS settings", "settings",
    [number("Service %"), select("Deduct stock", "Kitchen", "Paid")],
    [["0", "Kitchen"]],
    { preserve: true, note: "Use Tax settings and Discounts for pricing. Update the first row to set the dine-in service charge and stock timing." },
  ),
  "order-types": resource(
    "Order types",
    "Order type",
    "bag",
    [...fields("Name", "Description"), active],
    [
      ["Dine-in", "Served at a table", "Active"],
      ["Takeaway", "Collected at the restaurant", "Active"],
      ["Delivery", "Delivered to the guest", "Active"],
    ],
  ),
  "reservation-statuses": resource(
    "Reservation statuses",
    "Status",
    "calendar",
    fields("Name", "Description"),
    [
      ["Confirmed", "Table reserved"],
      ["Seated", "Guests seated"],
      ["Completed", "Visit complete"],
      ["Cancelled", "Booking cancelled"],
    ],
    { readonly: true },
  ),
  roles: resource(
    "Roles and permissions",
    "Role",
    "users",
    fields("Role", "Permissions"),
    [
      ["Admin", "Manage restaurant modules and staff role assignments"],
      ["Chef", "Read orders and update kitchen preparation"],
      ["Waiter", "Assigned tables, order entry, service and bills"],
      ["Cashier", "POS orders, checkout, payments, receipts and own register"],
      ["Manager", "POS reports, refunds and register management"],
      ["Customer", "Own orders, bookings, profile and reviews"],
    ],
    { readonly: true },
  ),
  sessions: resource(
    "Active sessions",
    "Session",
    "clock",
    fields("Account", "Role", "Started"),
    [],
    { readonly: true },
  ),
  notifications: resource(
    "Notifications",
    "Notification",
    "bell",
    [...fields("Title", "Message"), select("Status", "Unread", "Read")],
    [
      ["Kitchen queue", "A new order is waiting for confirmation.", "Unread"],
      ["Inventory alert", "Mozzarella is below the minimum stock level.", "Unread"],
    ],
  ),
  audit: resource(
    "Audit logs",
    "Audit event",
    "clock",
    fields("Action", "Actor", "Resource", "Time"),
    [],
    { readonly: true },
  ),
  settings: resource(
    "General settings",
    "Setting",
    "settings",
    fields("Setting", "Value"),
    [
      ["Restaurant name", "FoodSense"],
      ["Currency", "PKR"],
      ["Timezone", "Asia/Karachi"],
      ["Default branch", branches[0]],
    ],
    { preserve: true },
  ),
};
export function initialRows(config: Resource): RecordRow[] {
  return (config.samples ?? []).map((sample, i) => ({
    id: "seed-" + i,
    ...Object.fromEntries(config.fields.map((f, j) => [f.name, sample[j] ?? ""])),
  }));
}
export function getRows(records: Record<string, RecordRow[]>, key: string) {
  return records[key] ?? initialRows(registry[key]);
}

export function TableView({
  columns,
  rows,
  empty = "No records found",
}: {
  columns: string[];
  rows: { id: string; cells: ReactNode[] }[];
  empty?: string;
}) {
  return (
    <section className="card data-card">
      {rows.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {columns.map((column) => (
                  <th scope="col" key={column}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  {row.cells.map((cell, i) => (
                    <td key={i}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title={empty} text="Try a different search or filter." />
      )}
    </section>
  );
}

export function RecordManager({ resourceKey }: { resourceKey: string }) {
  const config = registry[resourceKey];
  const { records, setRecords, tell, account, orders, session, signOut } = useApp();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All statuses");
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<RecordRow | null | undefined>();
  const [view, setView] = useState<RecordRow>();
  const [remove, setRemove] = useState<RecordRow>();
  const [error, setError] = useState("");
  const stock = resourceKey === "stock";
  const branchOptions = getRows(records, "branches").filter((row) => row.Status === "Active").map((row) => row.Name);
  const rows =
    resourceKey === "sessions" && session
      ? [{ id: "current", Account: session.email, Role: session.role, Started: "This browser" }]
      : getRows(records, resourceKey);
  const orderedRows = resourceKey === "movements" ? [...rows].sort((a, b) => (b.Date ?? "").localeCompare(a.Date ?? "")) : rows;
  const statusOf = (r: RecordRow) =>
    stock ? (Number(r.Quantity) < Number(r.Minimum) ? "Low stock" : "In stock") : r.Status;
  const statuses = [...new Set(rows.map(statusOf).filter(Boolean))];
  const results = orderedRows.filter(
    (r) =>
      Object.values(r).some((value) => value.toLowerCase().includes(query.trim().toLowerCase())) &&
      (filter === "All statuses" || statusOf(r) === filter),
  );
  const size = 8;
  const pages = Math.max(1, Math.ceil(results.length / size));
  const visiblePage = Math.min(page, pages);
  function saveRows(next: RecordRow[], action: string, item: string) {
    const event = {
      id: crypto.randomUUID(),
      Action: action,
      Actor: account?.email ?? "Demo operator",
      Resource: config.title + " · " + item,
      Time: new Date().toLocaleString("en-PK", { timeZone: "Asia/Karachi" }),
    };
    return setRecords({ ...records, [resourceKey]: next, audit: [event, ...getRows(records, "audit")] });
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const row: RecordRow = {
      id: editor?.id ?? crypto.randomUUID(),
      ...Object.fromEntries(
        config.fields.map((f) => [f.name, String(data.get(f.name) ?? "").trim()]),
      ),
    };
    const first = config.fields[0].name;
    if (config.fields.some((f) => !f.optional && !row[f.name])) {
      setError("Complete all required fields.");
      return;
    }
    if (
      rows.some(
        (r) =>
          r.id !== row.id &&
          r[first].toLowerCase() === row[first].toLowerCase() &&
          (resourceKey !== "attendance" || r.Date === row.Date) &&
          (resourceKey !== "stock" || r.Branch === row.Branch),
      )
    ) {
      setError("A matching record already exists.");
      return;
    }
    if (
      ["coupons", "discounts", "taxes", "pos-settings"].includes(resourceKey) &&
      (Number(row.Discount ?? row.Percent ?? row.Rate ?? row["Service %"]) > 100 ||
        Number(row.Discount ?? row.Percent ?? row.Rate ?? row["Service %"]) < 0)
    ) {
      setError("Enter a percentage from 0 to 100.");
      return;
    }
    const saved = await saveRows(
      editor ? rows.map((r) => (r.id === row.id ? row : r)) : [row, ...rows],
      editor ? "Updated" : "Created",
      row[first],
    );
    if (saved === false) return;
    setEditor(undefined);
    tell(config.singular + " saved.");
  }
  return (
    <>
      {config.note && <p className="muted">{config.note}</p>}
      <div className="workspace-toolbar">
        <label className="search-box">
          <Icon name="search" />
          <input
            aria-label={"Search " + config.title.toLowerCase()}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder={"Search " + config.title.toLowerCase() + "..."}
          />
        </label>
        {statuses.length > 0 && (
          <select
            aria-label="Filter by status"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setPage(1);
            }}
          >
            <option>All statuses</option>
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
        {!config.readonly && (resourceKey !== "pos-settings" || rows.length === 0) && (
          <button
            className="btn solid"
            onClick={() => {
              setError("");
              setEditor(null);
            }}
          >
            <Icon name="plus" size={17} /> Add {config.singular}
          </button>
        )}
      </div>
      <TableView
        columns={[
          ...config.fields.map((f) => f.name),
          ...(stock ? ["Stock status"] : []),
          "Actions",
        ]}
        rows={results.slice((visiblePage - 1) * size, visiblePage * size).map((r) => ({
          id: r.id,
          cells: [
            ...config.fields.map((f, i) =>
              f.name === "Status" ? (
                <Badge>{r[f.name]}</Badge>
              ) : i === 0 ? (
                <strong>{r[f.name]}</strong>
              ) : (
                r[f.name] || "—"
              ),
            ),
            ...(stock ? [<Badge>{statusOf(r)}</Badge>] : []),
            <div className="table-buttons">
              <button onClick={() => setView(r)}>View</button>
              {!config.readonly && (
                <button
                  onClick={() => {
                    setError("");
                    setEditor(r);
                  }}
                >
                  Edit
                </button>
              )}
              {!config.readonly &&
                !config.preserve &&
                !(resourceKey === "coupons" && orders.some((o) => o.coupon === r.Code)) && (
                  <button className="danger-text" onClick={() => setRemove(r)}>
                    Delete
                  </button>
                )}
              {resourceKey === "sessions" && (
                <button className="danger-text" onClick={() => setRemove(r)}>
                  Revoke
                </button>
              )}
            </div>,
          ],
        }))}
      />
      <div className="pager">
        <span>
          {results.length} {results.length === 1 ? "record" : "records"}
        </span>
        <button
          className="btn quiet"
          onClick={() => setPage(visiblePage - 1)}
          disabled={visiblePage <= 1}
        >
          Previous
        </button>
        <span>
          {visiblePage} / {pages}
        </span>
        <button
          className="btn quiet"
          onClick={() => setPage(visiblePage + 1)}
          disabled={visiblePage >= pages}
        >
          Next
        </button>
      </div>
      {editor !== undefined && (
        <Modal
          title={(editor ? "Edit " : "Add ") + config.singular.toLowerCase()}
          close={() => setEditor(undefined)}
        >
          <form className="stack" onSubmit={save}>
            <div className="field-grid">
              {config.fields.map((f) => {
                const selected = editor?.[f.name];
                const options = f.name === "Branch" ? [...new Set([...branchOptions, ...(selected ? [selected] : [])])] : f.options;
                return <label key={f.name}>
                  {f.name}
                  {options ? (
                    <select name={f.name} defaultValue={selected ?? options[0]} required={!f.optional}>
                      {options.length === 0 && <option value="">No active branches</option>}
                      {options.map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      name={f.name}
                      type={f.type ?? "text"}
                      min={f.type === "number" ? 0 : undefined}
                      step={f.type === "number" ? "any" : undefined}
                      required={!f.optional}
                      defaultValue={editor?.[f.name]}
                    />
                  )}
                </label>;
              })}
            </div>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="row-buttons">
              <button type="button" className="btn quiet" onClick={() => setEditor(undefined)}>
                Cancel
              </button>
              <button className="btn solid">Save {config.singular}</button>
            </div>
          </form>
        </Modal>
      )}
      {view && (
        <Modal title={config.singular + " details"} close={() => setView(undefined)}>
          <dl className="detail-list">
            {config.fields.map((f) => (
              <div key={f.name}>
                <dt>{f.name}</dt>
                <dd>{view[f.name] || "—"}</dd>
              </div>
            ))}
          </dl>
        </Modal>
      )}
      {remove && (
        <Modal
          title={resourceKey === "sessions" ? "Revoke this session?" : "Delete this record?"}
          close={() => setRemove(undefined)}
        >
          <div className="stack">
            <p>
              {resourceKey === "sessions"
                ? "This browser will return to the login screen."
                : remove[config.fields[0].name] + " will be removed."}
            </p>
            <div className="row-buttons">
              <button className="btn quiet" onClick={() => setRemove(undefined)}>
                Cancel
              </button>
              <button
                className="btn solid"
                onClick={() => {
                  if (resourceKey === "sessions") {
                    signOut();
                    return;
                  }
                  saveRows(
                    rows.filter((r) => r.id !== remove.id),
                    "Deleted",
                    remove[config.fields[0].name],
                  );
                  setRemove(undefined);
                  tell("Record removed.");
                }}
              >
                Confirm
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
