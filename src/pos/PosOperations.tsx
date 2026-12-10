import { useState } from "react";
import type { FormEvent } from "react";
import { localTime } from "../data";
import { TableView } from "../Management";
import { useApp } from "../store";
import { Badge, Empty, Icon, Modal } from "../ui";
import {
  asPos,
  balance,
  branchList,
  currency,
  deliveryStages,
  expectedCash,
  methods,
  paidAmount,
  paisa,
  paymentLabel,
  restaurantDate,
} from "../../functions/posModel";
import type { Method, PosOrder, Register } from "../../functions/posModel";
import {
  OrderSummary,
  orderNumber,
  PosErrorMessage,
  PosReceipt,
  usePosMutation,
  useRegisters,
} from "./PosShared";

export function PosOrders() {
  const { orders, session, go } = useApp();
  const root = "/" + session?.role.toLowerCase();
  const canTakePayment = session?.role === "Admin" || session?.role === "Cashier";
  const supervisor = session?.role === "Admin" || session?.role === "Manager";
  const waiter = session?.role === "Waiter";
  const [query, setQuery] = useState(
    () => new URLSearchParams(window.location.hash.split("?")[1]).get("order") ?? "",
  );
  const [branch, setBranch] = useState("");
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState("");
  const [receipt, setReceipt] = useState("");
  const [refund, setRefund] = useState("");
  const [cancel, setCancel] = useState("");
  const action = usePosMutation();
  const sales = orders.flatMap((entry) => {
    const order = asPos(entry);
    return order && (!waiter || order.type === "Dine-in") ? [order] : [];
  });
  const rows = sales.filter(
    (order) =>
      (!branch || order.branch === branch) &&
      [order.id, order.customer, order.table, order.pos.phone].some((value) =>
        value.toLowerCase().includes(query.trim().toLowerCase()),
      ) &&
      (!filter ||
        (filter === "Bill requested"
          ? order.billed && balance(order.pos) > 0
          : paymentLabel(order.pos) === filter)),
  );
  const selectedOrder = sales.find((order) => order.id === selected);
  const printed = sales.find((order) => order.id === receipt);
  const refundOrder = sales.find((order) => order.id === refund);
  const cancelOrder = sales.find((order) => order.id === cancel);
  const canAppend = (order: PosOrder) =>
    !order.pos.refund &&
    order.type === "Dine-in" &&
    ["Pending", "Preparing", "Ready"].includes(order.status);
  function openInTerminal(order: PosOrder) {
    go(root + "/pos?order=" + encodeURIComponent(order.id));
  }
  return (
    <div className="stack">
      <div className="pos-filterbar">
        <label>
          Search orders
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Order, customer or table"
          />
        </label>
        <label>
          Branch
          <select value={branch} onChange={(event) => setBranch(event.target.value)}>
            <option value="">All branches</option>
            {[...new Set(sales.map((order) => order.branch))].map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label>
          Payment status
          <select value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option value="">All statuses</option>
            {[
              "Bill requested",
              "Unpaid",
              "Partially paid",
              "Paid",
              "No payment due",
              "Refunded",
            ].map((entry) => (
              <option key={entry}>{entry}</option>
            ))}
          </select>
        </label>
      </div>
      <PosErrorMessage error={action.error} />
      <TableView
        columns={[
          "Order",
          "Service",
          "Branch",
          "Placed",
          "Kitchen",
          "Payment",
          "Balance",
          "Actions",
        ]}
        empty="No matching POS orders"
        rows={rows.map((order) => ({
          id: order.id,
          cells: [
            <div>
              <strong>{orderNumber(order.id)}</strong>
              <small className="pos-table-note">{order.customer || "Walk-in"}</small>
            </div>,
            order.type + (order.table ? " · " + order.table : ""),
            order.branch,
            localTime(order.created),
            <div>
              <Badge>{order.status}</Badge>
              {order.type === "Delivery" && (
                <small className="pos-table-note">{order.pos.deliveryStatus}</small>
              )}
            </div>,
            <div>
              <Badge>{paymentLabel(order.pos)}</Badge>
              {order.billed && balance(order.pos) > 0 && (
                <small className="pos-table-note">Bill requested</small>
              )}
            </div>,
            currency(balance(order.pos)),
            <div className="table-buttons">
              <button onClick={() => setSelected(order.id)}>View</button>
              {(canTakePayment || supervisor) && (
                <button onClick={() => setReceipt(order.id)}>Receipt</button>
              )}
              {canTakePayment && balance(order.pos) > 0 && order.status !== "Cancelled" && (
                <button onClick={() => openInTerminal(order)}>Collect payment</button>
              )}
              {canAppend(order) && (waiter || canTakePayment) && (
                <button onClick={() => openInTerminal(order)}>Add items</button>
              )}
            </div>,
          ],
        }))}
      />
      {selectedOrder && (
        <Modal
          title={orderNumber(selectedOrder.id)}
          close={() => {
            setSelected("");
            action.clearError();
          }}
        >
          <div className="stack">
            <OrderSummary order={selectedOrder} />
            {selectedOrder.type === "Delivery" && (
              <p>
                Delivery status <Badge>{selectedOrder.pos.deliveryStatus}</Badge>
              </p>
            )}
            <PosErrorMessage error={action.error} />
            <div className="row-buttons wrap">
              {(canTakePayment || waiter) &&
                selectedOrder.type === "Dine-in" &&
                !selectedOrder.billed &&
                selectedOrder.status !== "Cancelled" && (
                  <button
                    className="btn quiet"
                    disabled={action.busy}
                    onClick={() =>
                      void action.submit(
                        { kind: "requestBill", id: selectedOrder.id },
                        "Bill requested.",
                      )
                    }
                  >
                    Request bill
                  </button>
                )}
              {canTakePayment &&
                selectedOrder.status === "Pending" &&
                selectedOrder.pos.payments.length === 0 && (
                  <button
                    className="btn quiet"
                    onClick={() => {
                      setCancel(selectedOrder.id);
                      setSelected("");
                    }}
                  >
                    Cancel unpaid order
                  </button>
                )}
              {canTakePayment &&
                selectedOrder.type === "Delivery" &&
                ["Ready", "Completed"].includes(selectedOrder.status) &&
                selectedOrder.pos.deliveryStatus !== "Delivered" &&
                !selectedOrder.pos.refund && (
                  <button
                    className="btn solid"
                    disabled={action.busy}
                    onClick={() =>
                      void action.submit(
                        {
                          kind: "delivery",
                          id: selectedOrder.id,
                          to: deliveryStages[
                            deliveryStages.indexOf(selectedOrder.pos.deliveryStatus) + 1
                          ],
                        },
                        "Delivery status updated.",
                      )
                    }
                  >
                    {selectedOrder.pos.deliveryStatus === "Pending"
                      ? "Send out for delivery"
                      : "Mark delivered"}
                  </button>
                )}
              {supervisor && !selectedOrder.pos.refund && paidAmount(selectedOrder.pos) > 0 && (
                <button
                  className="btn quiet"
                  onClick={() => {
                    setRefund(selectedOrder.id);
                    setSelected("");
                  }}
                >
                  Record refund
                </button>
              )}
            </div>
          </div>
        </Modal>
      )}
      {printed && <PosReceipt order={printed} close={() => setReceipt("")} />}
      {cancelOrder && (
        <Modal
          title="Cancel unpaid order?"
          close={() => {
            if (!action.busy) setCancel("");
          }}
        >
          <div className="stack">
            <p>{orderNumber(cancelOrder.id)} will disappear from the active kitchen queue.</p>
            <PosErrorMessage error={action.error} />
            <button
              className="btn solid"
              disabled={action.busy}
              onClick={async () => {
                if (
                  await action.submit(
                    {
                      kind: "status",
                      id: cancelOrder.id,
                      from: cancelOrder.status,
                      to: "Cancelled",
                    },
                    "Order cancelled.",
                  )
                )
                  setCancel("");
              }}
            >
              Confirm cancellation
            </button>
          </div>
        </Modal>
      )}
      {refundOrder && (
        <Modal
          title="Confirm refund"
          close={() => {
            if (!action.busy) {
              setRefund("");
              action.clearError();
            }
          }}
        >
          <form
            className="stack"
            onSubmit={async (event) => {
              event.preventDefault();
              const reason = String(new FormData(event.currentTarget).get("reason")).trim();
              if (
                await action.submit(
                  {
                    kind: "refund",
                    id: refundOrder.id,
                    revision: refundOrder.pos.revision,
                    reason,
                  },
                  "Refund recorded.",
                )
              )
                setRefund("");
            }}
          >
            <p>Record the full amount collected for {orderNumber(refundOrder.id)}.</p>
            {methods.map((method) => {
              const amount = refundOrder.pos.payments
                .filter((payment) => payment.method === method)
                .reduce((sum, item) => sum + item.amount, 0);
              return (
                amount > 0 && (
                  <div key={method} className="row-between">
                    <span>{method}</span>
                    <strong>{currency(amount)}</strong>
                  </div>
                )
              );
            })}
            <label>
              Refund reason
              <textarea required name="reason" maxLength={150} />
            </label>
            <label className="check-field">
              <input type="checkbox" required /> I returned these amounts using the original payment
              methods.
            </label>
            <PosErrorMessage error={action.error} />
            <button className="btn solid" disabled={action.busy}>
              Record {currency(paidAmount(refundOrder.pos))} refund
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}

type RegisterAction = "open" | "deposit" | "withdraw" | "close";
export function PosRegister() {
  const { records, uid, firebase } = useApp();
  const { registers, ready } = useRegisters();
  const branches = branchList(records);
  const [branch, setBranch] = useState(
    () =>
      new URLSearchParams(window.location.hash.split("?")[1]).get("branch") ?? branches[0] ?? "",
  );
  const [dialog, setDialog] = useState<{ kind: RegisterAction; register?: Register }>();
  const [selected, setSelected] = useState("");
  const action = usePosMutation();
  const visible = registers.filter((register) => register.branch === branch);
  const ownOpen = visible.find((register) => !register.closed && register.ownerUid === uid);
  const inspected = registers.find((register) => register.id === selected);
  const display =
    dialog?.kind === "open"
      ? "Open register"
      : dialog?.kind === "close"
        ? "Close register"
        : dialog?.kind === "deposit"
          ? "Deposit cash"
          : "Withdraw cash";
  function start(kind: RegisterAction, register?: Register) {
    action.clearError();
    setDialog({ kind, register });
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialog) return;
    const form = new FormData(event.currentTarget);
    const amount = paisa(Number(form.get("amount")));
    const { kind, register } = dialog;
    const command =
      kind === "open"
        ? ({ kind, amount, branch } as const)
        : kind === "close"
          ? ({ kind, amount, id: register!.id } as const)
          : ({
              kind: "cash",
              direction: kind,
              id: register!.id,
              amount,
              reason: String(form.get("reason")).trim(),
            } as const);
    if (
      await action.submit(
        command,
        kind === "open"
          ? "Register opened."
          : kind === "close"
            ? "Register closed."
            : "Cash movement recorded.",
      )
    )
      setDialog(undefined);
  }
  return (
    <div className="stack">
      <div className="pos-filterbar">
        <label>
          Branch
          <select value={branch} onChange={(event) => setBranch(event.target.value)}>
            {!branches.includes(branch) && (
              <option value={branch}>{branch || "Choose branch"}</option>
            )}
            {branches.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <button
          className="btn solid"
          disabled={!ready || !branch || Boolean(ownOpen)}
          onClick={() => start("open")}
        >
          <Icon name="plus" /> Open my register
        </button>
      </div>
      {!firebase && <p className="notice">Local demo register. Entries stay in this browser.</p>}
      {!ready && <p role="status">Loading register sessions…</p>}
      {ownOpen && (
        <div className="pos-metrics">
          <Metric label="Opening cash" value={currency(ownOpen.opening)} />
          <Metric label="Cash received" value={currency(ownOpen.cashSales)} />
          <Metric label="Cash deposits" value={currency(ownOpen.deposits)} />
          <Metric label="Cash withdrawals" value={currency(ownOpen.withdrawals)} />
          <Metric label="Cash refunds" value={currency(ownOpen.cashRefunds)} />
          <Metric label="Expected cash" value={currency(expectedCash(ownOpen))} />
        </div>
      )}
      <TableView
        columns={[
          "Cashier",
          "Opened",
          "Closed",
          "Expected",
          "Actual closing",
          "Difference",
          "Actions",
        ]}
        empty="No register sessions at this branch"
        rows={visible.map((register) => ({
          id: register.id,
          cells: [
            register.cashier,
            localTime(register.opened),
            register.closed ? localTime(register.closed) : <Badge>Open</Badge>,
            currency(expectedCash(register)),
            register.actual !== undefined ? currency(register.actual) : "—",
            register.actual !== undefined
              ? currency(register.actual - expectedCash(register))
              : "—",
            <div className="table-buttons">
              <button onClick={() => setSelected(register.id)}>Details</button>
              {!register.closed && (
                <>
                  <button onClick={() => start("deposit", register)}>Deposit</button>
                  <button onClick={() => start("withdraw", register)}>Withdraw</button>
                  <button onClick={() => start("close", register)}>Close</button>
                </>
              )}
            </div>,
          ],
        }))}
      />
      {inspected && (
        <Modal title="Register session" close={() => setSelected("")} wide>
          <div className="stack">
            <p>
              {inspected.cashier} · {inspected.branch} · {localTime(inspected.opened)}
            </p>
            <dl className="pos-totals">
              {(
                [
                  ["Opening cash", inspected.opening],
                  ["Cash received", inspected.cashSales],
                  ["Cash refunds", inspected.cashRefunds],
                  ["Deposits", inspected.deposits],
                  ["Withdrawals", inspected.withdrawals],
                  ["Expected cash", expectedCash(inspected)],
                  ...(inspected.actual === undefined
                    ? []
                    : [
                        ["Actual cash", inspected.actual],
                        ["Cash difference", inspected.actual - expectedCash(inspected)],
                      ]),
                ] as [string, number][]
              ).map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{currency(value)}</dd>
                </div>
              ))}
            </dl>
            {inspected.closedBy && (
              <p>
                Closed by {inspected.closedBy} · {localTime(inspected.closed!)}
              </p>
            )}
            <TableView
              columns={["Time", "Movement", "Amount", "Cashier", "Reason"]}
              empty="No deposits or withdrawals"
              rows={inspected.movements.map((movement, index) => ({
                id: String(index),
                cells: [
                  localTime(movement.at),
                  movement.kind,
                  currency(movement.amount),
                  movement.actor,
                  movement.reason,
                ],
              }))}
            />
          </div>
        </Modal>
      )}
      {dialog && (
        <Modal
          title={display}
          close={() => {
            if (!action.busy) setDialog(undefined);
          }}
        >
          <form className="stack" onSubmit={save}>
            <p>
              {dialog.register ? dialog.register.cashier + " · " + dialog.register.branch : branch}
            </p>
            {dialog.register && (
              <p>
                Expected cash <strong>{currency(expectedCash(dialog.register))}</strong>
              </p>
            )}
            <label>
              {dialog.kind === "open"
                ? "Opening cash (Rs.)"
                : dialog.kind === "close"
                  ? "Actual cash counted (Rs.)"
                  : "Amount (Rs.)"}
              <input
                name="amount"
                type="number"
                step=".01"
                min={["open", "close"].includes(dialog.kind) ? "0" : ".01"}
                max="1000000"
                required
              />
            </label>
            {["deposit", "withdraw"].includes(dialog.kind) && (
              <label>
                Reason
                <textarea name="reason" required maxLength={150} />
              </label>
            )}
            <PosErrorMessage error={action.error} />
            <button className="btn solid" disabled={action.busy}>
              {display}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <article className="card pos-metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}
function bucket(day: string, period: string) {
  if (period === "Monthly") return day.slice(0, 7);
  if (period === "Weekly") {
    const date = new Date(day + "T00:00:00Z");
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    return date.toISOString().slice(0, 10);
  }
  return day;
}
const aggregate = (map: Map<string, number>, label: string, amount: number) =>
  map.set(label, (map.get(label) ?? 0) + amount);
const ranked = (map: Map<string, number>) =>
  [...map].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
function exportReport(rows: (string | number)[][]) {
  const csv = rows
    .map((row) =>
      row
        .map((value) => {
          const safe =
            typeof value === "string" && /^[\s]*[=+\-@]/.test(value) ? "'" + value : String(value);
          return '"' + safe.replace(/"/g, '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "foodsense-pos-sales.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function PosReports() {
  const { orders, menu, firebase, records } = useApp();
  const today = restaurantDate(new Date());
  const [from, setFrom] = useState(today.slice(0, 8) + "01");
  const [to, setTo] = useState(today);
  const [period, setPeriod] = useState("Daily");
  const [branch, setBranch] = useState("");
  const sales = orders.flatMap((entry) => {
    const order = asPos(entry);
    return order && (!branch || order.branch === branch) ? [order] : [];
  });
  const inRange = (date: string) => (!from || date >= from) && (!to || date <= to);
  const placed = sales.filter(
    (order) => order.status !== "Cancelled" && inRange(restaurantDate(order.created)),
  );
  const revenue = new Map<string, number>();
  const menuQuantities = new Map<string, number>();
  const categories = new Map<string, number>();
  const cashiers = new Map<string, number>();
  const types = new Map<string, number>();
  const methodsSum = new Map<Method | string, number>();
  const refunds: PosOrder[] = [];
  const csv: (string | number)[][] = [
    ["Type", "Date", "Order ID", "Branch", "Cashier", "Service", "Method", "Amount PKR", "Reason"],
  ];
  let todayNet = 0;
  let gross = 0;
  let refundTotal = 0;
  for (const order of sales) {
    const sale = order.pos;
    for (const payment of sale.payments) {
      const day = restaurantDate(payment.recordedAt);
      if (day === today) todayNet += payment.amount;
      if (!inRange(day)) continue;
      gross += payment.amount;
      aggregate(revenue, bucket(day, period), payment.amount);
      aggregate(methodsSum, payment.method, payment.amount);
      aggregate(cashiers, payment.cashier, payment.amount);
      aggregate(types, order.type, payment.amount);
      csv.push([
        "Payment",
        day,
        order.id,
        order.branch,
        payment.cashier,
        order.type,
        payment.method,
        payment.amount / 100,
        "",
      ]);
    }
    if (sale.refund) {
      const day = restaurantDate(sale.refund.at);
      if (day === today) todayNet -= sale.refund.amount;
      if (inRange(day)) {
        refunds.push(order);
        refundTotal += sale.refund.amount;
        aggregate(revenue, bucket(day, period), -sale.refund.amount);
        csv.push([
          "Refund",
          day,
          order.id,
          order.branch,
          sale.refund.cashier,
          order.type,
          order.payment,
          -sale.refund.amount / 100,
          sale.refund.reason,
        ]);
      }
    }
    const settledAt = sale.payments[sale.payments.length - 1]?.recordedAt;
    if (order.paid && !sale.refund && settledAt && inRange(restaurantDate(settledAt))) {
      for (const line of order.lines) {
        aggregate(menuQuantities, line.name, line.quantity);
        aggregate(
          categories,
          line.posCategory ??
            menu.find((dish) => dish.id === line.dishId)?.category ??
            "Uncategorized",
          paisa(line.price) * line.quantity,
        );
      }
    }
  }
  const trend = [...revenue].sort(([a], [b]) => a.localeCompare(b));
  const scale = Math.max(1, ...trend.map(([, value]) => Math.abs(value)));
  const groups: {
    title: string;
    headers: string[];
    values: Map<string, number>;
    units?: boolean;
  }[] = [
    {
      title: "Best-selling items",
      headers: ["Dish", "Quantity"],
      values: menuQuantities,
      units: true,
    },
    { title: "Sales by category", headers: ["Category", "Item subtotal"], values: categories },
    { title: "Payments by cashier", headers: ["Cashier", "Collected"], values: cashiers },
    { title: "Payments by order type", headers: ["Order type", "Collected"], values: types },
    { title: "Payment methods", headers: ["Method", "Collected"], values: methodsSum },
  ];
  const hasActivity = csv.length > 1 || placed.length > 0;
  csv.push(
    [],
    ["Metric", "Value"],
    ["From", from],
    ["To", to],
    ["Branch", branch || "All branches"],
    ["Orders placed", placed.length],
    ["Gross receipts (PKR)", gross / 100],
    ["Refunds (PKR)", refundTotal / 100],
    ["Net revenue (PKR)", (gross - refundTotal) / 100],
    [],
    [period + " period", "Net revenue (PKR)"],
    ...trend.map(([date, value]) => [date, value / 100]),
  );
  for (const group of groups) {
    csv.push(
      [],
      [group.title, group.units ? "Quantity" : "Amount (PKR)"],
      ...ranked(group.values).map(([label, value]) => [label, group.units ? value : value / 100]),
    );
  }
  const invalidDates = Boolean(from && to && from > to);
  return (
    <div className="stack">
      <div className="pos-filterbar">
        <label>
          From
          <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label>
          To
          <input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
        </label>
        <label>
          Branch
          <select value={branch} onChange={(event) => setBranch(event.target.value)}>
            <option value="">All branches</option>
            {[
              ...new Set([
                ...branchList(records),
                ...orders.filter((order) => order.pos).map((order) => order.branch),
              ]),
            ].map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <button
          className="btn quiet"
          disabled={invalidDates || !hasActivity}
          onClick={() => exportReport(csv)}
        >
          <Icon name="download" /> Export CSV
        </button>
      </div>
      {!firebase && (
        <p className="notice">Local demo. Reports include POS activity recorded in this browser.</p>
      )}
      {invalidDates ? (
        <PosErrorMessage error="The end date must be on or after the start date." />
      ) : (
        <>
          <div className="pos-metrics">
            <Metric label="Today's net sales" value={currency(todayNet)} />
            <Metric label="Orders placed" value={placed.length} />
            <Metric
              label="Average order value"
              value={currency(
                placed.length
                  ? Math.round(
                      placed.reduce((sum, order) => sum + order.pos.bill.total, 0) / placed.length,
                    )
                  : 0,
              )}
            />
            <Metric label="Cash sales" value={currency(methodsSum.get("Cash") ?? 0)} />
            <Metric label="Card sales" value={currency(methodsSum.get("Card") ?? 0)} />
            <Metric
              label="Wallet sales"
              value={currency(
                (methodsSum.get("JazzCash") ?? 0) + (methodsSum.get("Easypaisa") ?? 0),
              )}
            />
            <Metric label="Refunds" value={currency(refundTotal)} />
            <Metric label="Net revenue" value={currency(gross - refundTotal)} />
          </div>
          <section className="card pos-report-card">
            <div className="row-between">
              <h2>Net revenue</h2>
              <label>
                Group by{" "}
                <select value={period} onChange={(event) => setPeriod(event.target.value)}>
                  <option>Daily</option>
                  <option>Weekly</option>
                  <option>Monthly</option>
                </select>
              </label>
            </div>
            {trend.length ? (
              <div role="list" aria-label={period + " net revenue"} className="pos-chart">
                {trend.map(([date, value]) => (
                  <div role="listitem" key={date} className="pos-chart-row">
                    <time>{date}</time>
                    <div className="pos-chart-track">
                      <i
                        className={value < 0 ? "negative" : ""}
                        style={{ width: `${(Math.abs(value) / scale) * 100}%` }}
                      />
                    </div>
                    <span>{currency(value)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <Empty
                title="No revenue in this period"
                text="Recorded payments and refunds appear here."
              />
            )}
          </section>
          <div className="pos-report-grid">
            {groups.map((group) => (
              <section className="card pos-report-card" key={group.title}>
                <h2>{group.title}</h2>
                <TableView
                  columns={group.headers}
                  rows={ranked(group.values).map(([label, value]) => ({
                    id: label,
                    cells: [label, group.units ? value : currency(value)],
                  }))}
                />
              </section>
            ))}
          </div>
          <section className="card pos-report-card">
            <h2>Refund report</h2>
            <TableView
              columns={["Order", "Branch", "Date", "Recorded by", "Refund", "Reason"]}
              empty="No refunds in this period"
              rows={refunds.map((order) => ({
                id: order.id,
                cells: [
                  orderNumber(order.id),
                  order.branch,
                  localTime(order.pos.refund!.at),
                  order.pos.refund!.cashier,
                  currency(order.pos.refund!.amount),
                  order.pos.refund!.reason,
                ],
              }))}
            />
          </section>
        </>
      )}
    </div>
  );
}
