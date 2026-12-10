import { createContext, useContext } from "react";
import type { PosCommand, PosResult } from "../functions/posModel";
import type { Account, Dish, Line, Order, Reservation, Review, Role, Status } from "./data";

export type Session = { email: string; role: Role };
export type RecordRow = Record<string, string> & { id: string };

export type State = {
  path: string;
  go: (path: string) => void;
  tell: (message: string) => void;
  account: Account | undefined;
  session: Session | null;
  firebase: boolean;
  uid: string;
  menuReady: boolean;
  posAction: (command: PosCommand, commandId?: string) => Promise<PosResult>;
  signIn: (account: Account, role: Role, remember: boolean, destination?: string) => void;
  signOut: () => void;
  accounts: Account[];
  setAccounts: (accounts: Account[]) => void;
  menu: Dish[];
  setMenu: (menu: Dish[]) => void;
  orders: Order[];
  setOrders: (orders: Order[]) => void | Promise<boolean>;
  advance: (order: Order, status: Status) => void;
  reservations: Reservation[];
  setReservations: (reservations: Reservation[]) => void | Promise<boolean>;
  reviews: Review[];
  setReviews: (reviews: Review[]) => void | Promise<boolean>;
  cart: Line[];
  setCart: (cart: Line[]) => void;
  favorites: string[];
  toggleFavorite: (id: string) => void;
  table: string;
  setTable: (table: string) => void;
  records: Record<string, RecordRow[]>;
  setRecords: (records: Record<string, RecordRow[]>) => void | Promise<boolean>;
};
export const AppContext = createContext<State | null>(null);
export function useApp() {
  const state = useContext(AppContext);
  if (!state) throw new Error("FoodSense provider is required");
  return state;
}
export const homeFor = (role: Role) =>
  ({
    Admin: "/admin/dashboard",
    Chef: "/chef/kitchen",
    Waiter: "/waiter/tables",
    Cashier: "/cashier/pos",
    Manager: "/manager/pos-reports",
    Customer: "/customer/home",
  })[role];
