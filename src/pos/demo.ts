import { useEffect, useState } from "react";
import type { Dish, Order } from "../data";
import type { RecordRow } from "../store";
import { getRows } from "../Management";
import { executePos } from "../../functions/posEngine";
import type { PosTransaction } from "../../functions/posEngine";
import type { Actor, PosRequest, Records } from "../../functions/posModel";

const demoStore = "foodsense-v2-pos-local";
const eventName = "foodsense-pos-demo";
type Documents = Record<string, object>;
function read<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function useDemoPosRows<T>(key: string, enabled: boolean) {
  const [documents, setDocuments] = useState(() => (enabled ? read<Documents>(demoStore, {}) : {}));
  useEffect(() => {
    if (!enabled) return;
    const sync = () => setDocuments(read<Documents>(demoStore, {}));
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener(eventName, sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(eventName, sync);
    };
  }, [enabled]);
  return enabled
    ? Object.entries(documents).flatMap(([path, entry]) =>
        path.startsWith(key + "/") ? [entry as T] : [],
      )
    : [];
}

type DemoData = {
  orders: Order[];
  menu: Dish[];
  records: Records;
  setOrders: (orders: Order[]) => void;
  setRecords: (records: Records) => void;
};
export function demoPos(actor: Actor, request: PosRequest, data: DemoData) {
  async function transact() {
    const documents = read<Documents>(demoStore, {});
    const orders = read("foodsense-v2-orders", data.orders);
    const menu = read("foodsense-v2-menu-v13", data.menu);
    const records = read("foodsense-v2-records", data.records);
    const writes = new Map<string, object | null>();
    const port: PosTransaction = {
      async get<T>(path: string) {
        const [collection, key] = path.split("/");
        if (collection === "orders")
          return structuredClone(orders.find((order) => order.id === key)) as T;
        if (collection === "menu") return menu.find((dish) => dish.id === key) as T;
        if (collection === "restaurantPrivate" || collection === "restaurantPublic") {
          const rows =
            records[key] ??
            (["stock", "movements", "discounts"].includes(key) ? getRows(records, key) : undefined);
          return (rows ? { rows } : undefined) as T;
        }
        return structuredClone(documents[path]) as T;
      },
      async tableOrders(branch, table) {
        return orders.filter((order) => order.branch === branch && order.table === table);
      },
      recordStockMovements(rows) {
        writes.set("restaurantPrivate/movements", {
          rows: [...rows, ...getRows(records, "movements")],
        });
      },
      set(path, value) {
        writes.set(path, value);
      },
      remove(path) {
        writes.set(path, null);
      },
    };
    const result = await executePos(port, actor, request);
    let nextOrders = orders;
    let nextRecords = records;
    for (const [path, value] of writes) {
      const [collection, key] = path.split("/");
      if (collection === "orders" && value) {
        const order = value as Order;
        const exists = nextOrders.some((entry) => entry.id === key);
        nextOrders = exists
          ? nextOrders.map((entry) => (entry.id === key ? order : entry))
          : [order, ...nextOrders];
      } else if (collection === "restaurantPrivate" && value) {
        nextRecords = { ...nextRecords, [key]: (value as { rows: RecordRow[] }).rows };
      } else if (value) documents[path] = value;
      else delete documents[path];
    }
    localStorage.setItem(demoStore, JSON.stringify(documents));
    if (nextOrders !== orders) data.setOrders(nextOrders);
    if (nextRecords !== records) data.setRecords(nextRecords);
    window.dispatchEvent(new Event(eventName));
    return result;
  }
  return navigator.locks ? navigator.locks.request("foodsense-demo-pos", transact) : transact();
}
