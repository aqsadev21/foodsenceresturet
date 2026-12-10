import type { Dish, Line, Order, OrderType, Role, Status } from "../src/data.js";
import type { RecordRow } from "../src/store.js";
import { branches, tables } from "../src/restaurantConfig.js";

export const methods = ["Cash", "Card", "JazzCash", "Easypaisa", "Bank Transfer"] as const;
export type Method = (typeof methods)[number];
export const deliveryStages = ["Pending", "Out for delivery", "Delivered"] as const;
export type DeliveryStage = (typeof deliveryStages)[number];
export type Payment = {
  method: Method;
  amount: number;
  received: number;
  change: number;
  reference: string;
  recordedAt: string;
  cashier: string;
  cashierUid: string;
  registerId: string;
};
export type Bill = {
  subtotal: number;
  discount: number;
  tax: number;
  service: number;
  delivery: number;
  total: number;
};
export type PosSale = {
  revision: number;
  cashier: string;
  cashierUid: string;
  phone: string;
  pickup: string;
  deliveryStatus: DeliveryStage;
  bill: Bill;
  payments: Payment[];
  refund?: { amount: number; at: string; cashier: string; reason: string; registerId: string };
  stockPoint: "Kitchen" | "Paid";
  stockNeeds: Record<string, number>;
  stockApplied: Record<string, number>;
  batch: number;
  preparedThrough?: number;
};
export type PosOrder = Order & { pos: PosSale; ownerUid?: string };
export type DraftItem = {
  id: string;
  dishId: string;
  size: string;
  quantity: number;
  note: string;
};
export type Draft = {
  id: string;
  branch: string;
  type: OrderType;
  table: string;
  customer: string;
  phone: string;
  address: string;
  pickup: string;
  note: string;
  delivery: number;
  discountId: string;
  items: DraftItem[];
  existing?: string;
};
export type Held = {
  id: string;
  ownerUid: string;
  saved: string;
  draft: Draft;
};
export type Register = {
  id: string;
  ownerUid: string;
  cashier: string;
  branch: string;
  opened: string;
  opening: number;
  cashSales: number;
  cashRefunds: number;
  deposits: number;
  withdrawals: number;
  movements: {
    at: string;
    actor: string;
    kind: "deposit" | "withdraw";
    amount: number;
    reason: string;
  }[];
  closed?: string;
  actual?: number;
  closedBy?: string;
};
export type Tender = { method: Method; amount: number; received: number; reference: string };
export type PosCommand =
  | {
      kind: "submit";
      draft: Draft;
      expected: Bill;
      revision: number;
      tenders: Tender[];
      holdId?: string;
    }
  | { kind: "hold"; draft: Draft }
  | { kind: "discard"; id: string }
  | { kind: "refund"; id: string; reason: string; revision: number }
  | { kind: "requestBill"; id: string }
  | { kind: "status"; id: string; from: Status; to: Status }
  | { kind: "delivery"; id: string; to: DeliveryStage }
  | { kind: "open"; branch: string; amount: number }
  | { kind: "close"; id: string; amount: number }
  | { kind: "cash"; id: string; direction: "deposit" | "withdraw"; amount: number; reason: string };
export type PosRequest = { commandId: string; role: Role; command: PosCommand };
export type PosResult = { id: string; lowStock?: string[] };
export type Actor = { uid: string; name: string; role: Role };
export type Records = Record<string, RecordRow[]>;

export const maxAmount = 100_000_000; // Paisa
export const paisa = (amount: number) => Math.round(amount * 100);
export function currency(amount: number) {
  return (
    "Rs. " +
    (amount / 100).toLocaleString("en-PK", {
      minimumFractionDigits: amount % 100 ? 2 : 0,
      maximumFractionDigits: 2,
    })
  );
}
export function restaurantDate(value: Date | string) {
  const fields = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  const field = (type: string) => fields.find((part) => part.type === type)?.value;
  return `${field("year")}-${field("month")}-${field("day")}`;
}

export function newDraft(branch: string, type: OrderType): Draft {
  return {
    id: crypto.randomUUID(),
    branch,
    type,
    table: "",
    customer: "",
    phone: "",
    address: "",
    pickup: "",
    note: "",
    delivery: 0,
    discountId: "",
    items: [],
  };
}
export function asPos(order?: Order): PosOrder | undefined {
  return order?.pos ? (order as PosOrder) : undefined;
}
export const paidAmount = (sale: PosSale) =>
  sale.payments.reduce((sum, payment) => sum + payment.amount, 0);
export const balance = (sale: PosSale) => (sale.refund ? 0 : sale.bill.total - paidAmount(sale));
export const paymentLabel = (sale: PosSale) =>
  sale.refund
    ? "Refunded"
    : sale.bill.total === 0
      ? "No payment due"
      : balance(sale) === 0
        ? "Paid"
        : sale.payments.length
          ? "Partially paid"
          : "Unpaid";
export const expectedCash = (register: Register) =>
  register.opening +
  register.cashSales +
  register.deposits -
  register.withdrawals -
  register.cashRefunds;

export function tableList(records: Records, branch: string) {
  const rows = records["table-records"];
  if (!rows) return tables.map((table) => ({ ...table, status: "Available" }));
  return rows
    .filter((row) => !row.Branch || row.Branch === branch)
    .map((row) => ({
      id: row["Table number"],
      seats: Number(row.Seats),
      area: row["Dining area"],
      status: row.Status,
    }));
}
export function branchList(records: Records) {
  return (
    records.branches
      ?.filter((row) => row.Status === "Active")
      .map((row) => row.Name)
      .filter(Boolean) ?? branches
  );
}
export function occupies(order: Order) {
  return (
    order.type === "Dine-in" &&
    order.status !== "Cancelled" &&
    (order.status !== "Completed" || Boolean(order.pos && !order.paid && !order.pos.refund))
  );
}
export function activeDiscounts(records: Records, day: string) {
  return (records.discounts ?? []).filter(
    (row) =>
      row.Status === "Active" &&
      (!row.Starts || row.Starts <= day) &&
      (!row.Ends || row.Ends >= day) &&
      Number(row.Percent) > 0 &&
      Number(row.Percent) <= 100,
  );
}
const bps = (percent: unknown, fallback: number) => {
  const value = Number(percent ?? fallback);
  return Number.isFinite(value) && value >= 0 && value <= 100
    ? Math.round(value * 100)
    : fallback * 100;
};
export function pricing(records: Records, draft: Draft, day: string) {
  const config = records["pos-settings"]?.[0];
  return {
    taxBps: bps(records.taxes?.find((row) => row.Status === "Active")?.Rate, 10),
    serviceBps: draft.type === "Dine-in" ? bps(config?.["Service %"], 0) : 0,
    discountBps: bps(
      activeDiscounts(records, day).find((row) => row.id === draft.discountId)?.Percent,
      0,
    ),
    stockPoint: config?.["Deduct stock"] === "Paid" ? ("Paid" as const) : ("Kitchen" as const),
  };
}
export function calculateBill(
  subtotal: number,
  discountBps: number,
  taxBps: number,
  serviceBps: number,
  delivery: number,
): Bill {
  const discount = Math.round((subtotal * discountBps) / 10_000);
  const taxable = subtotal - discount;
  const tax = Math.round((taxable * taxBps) / 10_000);
  const service = Math.round((taxable * serviceBps) / 10_000);
  return { subtotal, discount, tax, service, delivery, total: taxable + tax + service + delivery };
}
export function appendBill(saved: Bill, added: Bill): Bill {
  return {
    subtotal: saved.subtotal + added.subtotal,
    discount: saved.discount + added.discount,
    tax: saved.tax + added.tax,
    service: saved.service + added.service,
    delivery: saved.delivery + added.delivery,
    total: saved.total + added.total,
  };
}
export function quote(
  records: Records,
  draft: Draft,
  day: string,
  subtotal: number,
  existing?: PosOrder,
): Bill {
  const rates = pricing(records, draft, day);
  // Previously sent items keep their original prices and charges.
  const added = calculateBill(
    subtotal,
    rates.discountBps,
    rates.taxBps,
    rates.serviceBps,
    !existing && draft.type === "Delivery" ? draft.delivery : 0,
  );
  return existing ? appendBill(existing.pos.bill, added) : added;
}
export function dishPrice(dish: Dish | undefined, size: string) {
  const price = paisa(dish?.sizes.find((variant) => variant.name === size)?.price ?? NaN);
  return Number.isSafeInteger(price) && price > 0 && price <= maxAmount ? price : undefined;
}
export function subtotalFor(items: DraftItem[], menu: Dish[]) {
  return items.reduce(
    (sum, item) =>
      sum +
      (dishPrice(
        menu.find((dish) => dish.id === item.dishId),
        item.size,
      ) ?? 0) *
        item.quantity,
    0,
  );
}
export function lineSubtotal(line: Line) {
  return paisa(line.price) * line.quantity;
}
