import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { localTime } from "../data";
import { firebaseMessage, useFirebaseRows } from "../firebase";
import { useApp } from "../store";
import { Badge, Icon, Logo, Modal } from "../ui";
import {
  balance,
  currency,
  lineSubtotal,
  paidAmount,
  paymentLabel,
} from "../../functions/posModel";
import type { Bill, Held, PosCommand, PosOrder, Register } from "../../functions/posModel";
import { useDemoPosRows } from "./demo";
import "./pos.css";

export function usePosMutation() {
  const app = useApp();
  const pending = useRef(false);
  const retry = useRef<{ payload: string; id: string }>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(command: PosCommand, success?: string) {
    if (pending.current) return;
    const payload = JSON.stringify(command);
    const id = retry.current?.payload === payload ? retry.current.id : crypto.randomUUID();
    try {
      pending.current = true;
      retry.current = { payload, id };
      setBusy(true);
      setError("");
      const result = await app.posAction(command, id);
      retry.current = null;
      const alerts = result.lowStock?.length
        ? " Low stock: " + result.lowStock.join(", ") + "."
        : "";
      if (success || alerts) app.tell((success ?? "") + alerts);
      return result;
    } catch (failure) {
      setError(firebaseMessage(failure, failure instanceof Error ? failure.message : undefined));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return { busy, error, submit, clearError: () => setError("") };
}

export function useHeldOrders() {
  const { firebase, uid, tell } = useApp();
  const [live, , ready] = useFirebaseRows<Held>(
    "posHeld",
    firebase ? { kind: "owner", uid } : { kind: "off" },
    tell,
  );
  const demo = useDemoPosRows<Held>("posHeld", !firebase).filter((held) => held.ownerUid === uid);
  return {
    held: [...(firebase ? live : demo)].sort((a, b) => b.saved.localeCompare(a.saved)),
    ready: !firebase || ready,
  };
}

export function useRegisters() {
  const { firebase, uid, tell, session } = useApp();
  const supervisor = ["Admin", "Manager"].includes(session?.role ?? "");
  const [live, , ready] = useFirebaseRows<Register>(
    "posRegisters",
    firebase ? { kind: supervisor ? "staff" : "owner", uid } : { kind: "off" },
    tell,
  );
  const demo = useDemoPosRows<Register>("posRegisters", !firebase).filter(
    (shift) => supervisor || shift.ownerUid === uid,
  );
  return {
    registers: [...(firebase ? live : demo)].sort((a, b) => b.opened.localeCompare(a.opened)),
    ready: !firebase || ready,
  };
}

export function BillDetails({ bill, paid }: { bill: Bill; paid?: number }) {
  const lines: [string, number][] = [
    ["Subtotal", bill.subtotal],
    ["Discount", -bill.discount],
    ["Tax", bill.tax],
    ["Service charge", bill.service],
    ["Delivery charge", bill.delivery],
  ];
  return (
    <dl className="pos-totals">
      {lines.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>
            {value < 0 ? "−" : ""}
            {currency(Math.abs(value))}
          </dd>
        </div>
      ))}
      <div className="pos-total">
        <dt>Grand total</dt>
        <dd>{currency(bill.total)}</dd>
      </div>
      {paid !== undefined && (
        <>
          <div>
            <dt>Recorded payments</dt>
            <dd>{currency(paid)}</dd>
          </div>
          <div>
            <dt>Balance due</dt>
            <dd>{currency(bill.total - paid)}</dd>
          </div>
        </>
      )}
    </dl>
  );
}

export function PosErrorMessage({ error }: { error: string }) {
  return error ? (
    <p className="form-error" role="alert">
      {error}
    </p>
  ) : null;
}

export const orderNumber = (id: string) =>
  id.startsWith("POS-") ? id.slice(0, 12).toUpperCase() : id;
export function PosReceiptContent({ order }: { order: PosOrder }) {
  const [width, setWidth] = useState(() =>
    localStorage.getItem("foodsense-receipt-width") === "58" ? "58" : "80",
  );
  const { records } = useApp();
  const paper = useRef<HTMLElement>(null);
  const [length, setLength] = useState(297);
  useEffect(() => {
    const element = paper.current;
    if (!element) return;
    const measure = () => setLength(Math.min(400, Math.max(80, Math.ceil(element.scrollHeight * 25.4 / 96 + 6))));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const branch = records.branches?.find((row) => row.Name === order.branch);
  const sale = order.pos;
  const cashiers = [...new Set(sale.payments.map((payment) => payment.cashier))];
  const issuedAt = sale.payments[sale.payments.length - 1]?.recordedAt ?? order.created;
  return (
    <>
      <style>{`@media print { @page { size: ${width}mm ${length}mm; margin: 2mm; } }`}</style>
      <div className="print-actions pos-receipt-controls">
        <label>
          Paper width
          <select
            value={width}
            onChange={(event) => {
              setWidth(event.target.value);
              localStorage.setItem("foodsense-receipt-width", event.target.value);
            }}
          >
            <option value="58">58 mm</option>
            <option value="80">80 mm</option>
          </select>
        </label>
        <button className="btn solid" onClick={() => window.print()}>
          <Icon name="print" /> Print receipt
        </button>
      </div>
      <article ref={paper} className={`pos-receipt pos-receipt-${width} print-target`}>
        <header>
          <Logo />
          <div>{order.branch}</div>
          {branch?.Address && <div>{branch.Address}</div>}
          {branch?.Phone && <div>{branch.Phone}</div>}
          <strong>Receipt {orderNumber(order.id)}</strong>
          <small>{localTime(issuedAt)}</small>
        </header>
        <div className="pos-receipt-meta">
          <div>
            {cashiers.length ? "Cashier" : "Order entered by"} <b>{cashiers.join(", ") || sale.cashier}</b>
          </div>
          <div>
            Order type{" "}
            <b>
              {order.type}
              {order.table ? " · " + order.table : ""}
            </b>
          </div>
          {order.customer && (
            <div>
              Customer <b>{order.customer}</b>
            </div>
          )}
          {sale.pickup && (
            <div>
              Pickup <b>{sale.pickup}</b>
            </div>
          )}
        </div>
        <ul className="pos-receipt-lines">
          {order.lines.map((line) => (
            <li key={line.key}>
              <strong>{line.name}</strong>
              <span>{currency(lineSubtotal(line))}</span>
              <small>
                {line.quantity} × {currency(Math.round(line.price * 100))} · {line.size}
              </small>
            </li>
          ))}
        </ul>
        <BillDetails bill={sale.bill} />
        <div className="pos-receipt-meta">
          {sale.payments.map((payment, index) => (
            <div key={index}>
              <span>{payment.method}</span>
              <b>{currency(payment.amount)}</b>
            </div>
          ))}
          {sale.payments.length > 0 && (
            <>
              <div>
                Amount received{" "}
                <b>{currency(sale.payments.reduce((sum, payment) => sum + payment.received, 0))}</b>
              </div>
              <div>
                Change{" "}
                <b>{currency(sale.payments.reduce((sum, payment) => sum + payment.change, 0))}</b>
              </div>
            </>
          )}
          {sale.refund ? (
            <div>
              Refunded <b>{currency(sale.refund.amount)}</b>
            </div>
          ) : (
            <div>
              Balance due <b>{currency(balance(sale))}</b>
            </div>
          )}
        </div>
        <footer>
          <b>{paymentLabel(sale)}</b>
          <p>Thank you for dining with FoodSense!</p>
        </footer>
      </article>
    </>
  );
}

export function PosReceipt({ order, close }: { order: PosOrder; close: () => void }) {
  return createPortal(
    <Modal title="Receipt preview" close={close}>
      <PosReceiptContent order={order} />
    </Modal>,
    document.body,
  );
}

export function OrderSummary({ order }: { order: PosOrder }) {
  return (
    <div className="stack">
      <div className="row-between">
        <strong>{order.customer || "Walk-in customer"}</strong>
        <Badge>{order.status}</Badge>
      </div>
      <p className="muted">
        {order.type} {order.table} · {order.branch}
      </p>
      {order.pos.phone && <p>{order.pos.phone}</p>}
      {order.address && <p>{order.address}</p>}
      {order.pos.pickup && <p>Pickup {order.pos.pickup}</p>}
      {order.note && <p className="notice">{order.note}</p>}
      <ul className="receipt-items">
        {order.lines.map((line) => (
          <li key={line.key}>
            {line.quantity} × {line.name} · {line.size}
            {line.note && <small>{line.note}</small>}
          </li>
        ))}
      </ul>
      <BillDetails
        bill={order.pos.bill}
        paid={order.pos.refund ? undefined : paidAmount(order.pos)}
      />
      <p>
        <Badge>{paymentLabel(order.pos)}</Badge>
      </p>
      {order.pos.payments.length > 0 && (
        <ul className="receipt-items">
          {order.pos.payments.map((payment, index) => (
            <li key={index}>
              {payment.method} · {currency(payment.amount)} · {payment.cashier}
              <small>
                {localTime(payment.recordedAt)}
                {payment.reference ? " · Ref " + payment.reference : ""}
              </small>
            </li>
          ))}
        </ul>
      )}
      {order.pos.refund && (
        <p className="notice">
          Refunded {currency(order.pos.refund.amount)} by {order.pos.refund.cashier}.{" "}
          {order.pos.refund.reason}
        </p>
      )}
    </div>
  );
}
