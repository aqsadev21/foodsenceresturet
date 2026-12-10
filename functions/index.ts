import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { executePos, PosError } from "./posEngine.js";
import type { PosTransaction } from "./posEngine.js";
import type { PosRequest } from "./posModel.js";
import type { Order, Role } from "../src/data.js";
import { isDeepStrictEqual } from "node:util";

initializeApp();
const database = getFirestore();
const staff: Role[] = ["Admin", "Manager", "Cashier", "Waiter", "Chef"];

export const posAction = onCall<PosRequest>(async ({ auth, data }) => {
  const email = auth?.token.email;
  if (!auth || !email || !auth.token.email_verified) {
    throw new HttpsError("permission-denied", "Sign in with a verified FoodSense staff account.");
  }
  const role = data?.role;
  if (!staff.includes(role))
    throw new HttpsError("permission-denied", "Choose a FoodSense staff role.");
  try {
    return await database.runTransaction(async (transaction) => {
      const [grant, profile] = await Promise.all([
        transaction.get(database.collection("staffAccess").doc(email.toLowerCase())),
        transaction.get(database.collection("profiles").doc(auth.uid)),
      ]);
      const granted = grant.get("roles");
      if (!Array.isArray(granted) || !granted.includes(role)) {
        throw new PosError(
          "This staff role is no longer assigned to your account.",
          "permission-denied",
        );
      }
      const name = String(profile.get("name") || auth.token.name || email).slice(0, 150);
      const writes: (() => void)[] = [];
      const port: PosTransaction = {
        async get<T>(path: string) {
          return (await transaction.get(database.doc(path))).data() as T | undefined;
        },
        async tableOrders(branch, table) {
          const rows = await transaction.get(
            database.collection("orders").where("branch", "==", branch).where("table", "==", table),
          );
          return rows.docs.map((row) => row.data() as Order);
        },
        recordStockMovements(rows) {
          for (const row of rows)
            writes.push(() =>
              transaction.set(
                database.doc("restaurantPrivate/movements/posEntries/" + row.id),
                row,
              ),
            );
        },
        set(path, value) {
          writes.push(() => transaction.set(database.doc(path), value));
        },
        remove(path) {
          writes.push(() => transaction.delete(database.doc(path)));
        },
      };
      const result = await executePos(port, { uid: auth.uid, name, role }, data);
      for (const write of writes) write();
      return result;
    });
  } catch (error) {
    if (error instanceof PosError) throw new HttpsError(error.code, error.message);
    throw error;
  }
});

// Keep restaurant inventory edits from overwriting a POS movement committed after
// the editing client loaded its stock snapshot.
type InventoryEdit = {
  previous: Record<string, { rows: object[] } | null>;
  next: Record<string, { rows: object[] } | null>;
};

export const editInventory = onCall<InventoryEdit>(async ({ auth, data }) => {
  const email = auth?.token.email;
  if (!auth || !email || !auth.token.email_verified)
    throw new HttpsError("permission-denied", "Sign in as a verified administrator.");
  const keys = Object.keys(data?.next ?? {});
  if (!keys.length || keys.some((key) => !["stock", "movements", "purchases"].includes(key)))
    throw new HttpsError("invalid-argument", "Invalid inventory update.");
  await database.runTransaction(async (transaction) => {
    const grant = await transaction.get(
      database.collection("staffAccess").doc(email.toLowerCase()),
    );
    if (!grant.get("roles")?.includes("Admin"))
      throw new HttpsError("permission-denied", "Administrator access required.");
    const refs = keys.map((key) => database.doc("restaurantPrivate/" + key));
    const snapshots = await transaction.getAll(...refs);
    for (const [index, key] of keys.entries()) {
      const existing = snapshots[index].data() ?? null;
      if (!isDeepStrictEqual(existing?.rows ?? null, data.previous[key]?.rows ?? null))
        throw new HttpsError(
          "failed-precondition",
          "Inventory changed during the edit. Reopen the form and try again.",
        );
      const next = data.next[key];
      if (
        next &&
        (!Array.isArray(next.rows) || !next.rows.every((row) => row && typeof row === "object"))
      )
        throw new HttpsError("invalid-argument", "Invalid inventory rows.");
      if (next) transaction.set(refs[index], { rows: next.rows });
      else transaction.delete(refs[index]);
    }
  });
});
