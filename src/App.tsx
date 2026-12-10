import { useEffect, useState } from "react";
import { Auth, InfoPage, Landing, PublicPage } from "./Public";
import FirebaseAuth from "./FirebaseAuth";
import {
  firebaseEnabled,
  firebaseLogout,
  firebasePos,
  firebaseMessage,
  firebaseSaveProfile,
  firebaseSetFavorites,
  firebaseSetStaff,
  useFirebaseIdentity,
  useFirebaseProfiles,
  useFirebasePosConfig,
  useFirebaseRecords,
  useFirebaseRows,
} from "./firebase";
import {
  CartPage,
  Catalog,
  CustomerPortal,
  DishDetails,
  OrderPage,
  QrLanding,
  ReservePage,
} from "./Customer";
import { Workspace } from "./Operations";
import { AppContext, homeFor } from "./store";
import type { RecordRow, Session } from "./store";
import {
  demoAccounts,
  initialOrders,
  initialReservations,
  initialReviews,
  progress,
  useDemoMenu,
  useStored,
} from "./data";
import type { Account, Dish, Line, Order, Reservation, Review, Role, Status } from "./data";
import { Empty, Icon } from "./ui";
import { demoPos } from "./pos/demo";
import type { PosCommand } from "../functions/posModel";

function route() {
  return window.location.hash.replace(/^#/, "").split("?")[0] || "/";
}
const rolePaths: Record<string, Role> = {
  admin: "Admin",
  chef: "Chef",
  waiter: "Waiter",
  manager: "Manager",
  cashier: "Cashier",
  customer: "Customer",
};

export default function App() {
  const [path, setPath] = useState(route);
  const [, root = "", id] = path.split("/");
  const required = rolePaths[root];
  const [demoUsers, setDemoUsers] = useStored("accounts", demoAccounts);
  const [local, setLocal] = useStored<Session | null>("session", null);
  const [temporary, setTemporary] = useStored<Session | null>("session", null, false);
  const [demoMenu, setDemoMenu] = useDemoMenu();
  const [demoOrders, setDemoOrders] = useStored("orders", initialOrders);
  const [demoReservations, setDemoReservations] = useStored("reservations", initialReservations);
  const [demoReviews, setDemoReviews] = useStored("reviews", initialReviews);
  const [cart, setCart] = useStored<Line[]>("cart", [], false);
  const [savedFavorites, setSavedFavorites] = useStored<Record<string, string[]>>("favorites", {});
  const [table, setTable] = useStored("table", "", false);
  const [demoRecords, setDemoRecords] = useStored<Record<string, RecordRow[]>>("records", {});
  const [toast, setToast] = useState({ message: "", time: 0 });
  const identity = useFirebaseIdentity();
  const storedSession = temporary ?? local;
  const demoAccount = demoUsers.find((a) => a.email === storedSession?.email);
  const activeAccount = firebaseEnabled ? identity.account : demoAccount;
  const selectedRole =
    storedSession?.email === activeAccount?.email ? storedSession?.role : undefined;
  const role =
    firebaseEnabled && required && activeAccount?.roles.includes(required)
      ? required
      : selectedRole && activeAccount?.roles.includes(selectedRole)
        ? selectedRole
        : firebaseEnabled
          ? activeAccount?.roles[0]
          : undefined;
  const member = activeAccount && role ? { email: activeAccount.email, role } : null;
  const session = firebaseEnabled ? member : storedSession;
  const isAdmin = identity.account?.roles.includes("Admin") ?? false;
  const isTeam = identity.account?.roles.some((role) => role !== "Customer") ?? false;
  const scope = identity.uid
    ? identity.account && isTeam
      ? { kind: "staff" as const, uid: identity.uid }
      : { kind: "owner" as const, uid: identity.uid }
    : { kind: "off" as const };
  const privateScope = identity.uid
    ? { kind: isAdmin ? ("staff" as const) : ("owner" as const), uid: identity.uid }
    : { kind: "off" as const };
  const [liveMenu, writeMenu, menuReady] = useFirebaseRows<Dish>("menu", { kind: "public" }, tell);
  const [liveOrders, writeOrders] = useFirebaseRows<Order>("orders", scope, tell);
  const [liveReservations, writeReservations] = useFirebaseRows<Reservation>(
    "reservations",
    privateScope,
    tell,
  );
  const [liveReviews, writeReviews] = useFirebaseRows<Review>("reviews", privateScope, tell);
  const [liveRecords, writeRecords] = useFirebaseRecords(isAdmin, identity.uid, tell);
  const posConfig = useFirebasePosConfig(isTeam && !isAdmin, identity.uid);
  const { accounts: liveAccounts, mine } = useFirebaseProfiles(identity, isAdmin, tell);
  const account =
    activeAccount && mine
      ? { ...activeAccount, name: mine.name, phone: mine.phone }
      : activeAccount;
  const accounts = firebaseEnabled
    ? isAdmin
      ? liveAccounts
      : account
        ? [account]
        : []
    : demoUsers;
  const favoriteKey = account?.email ?? "guest";
  const favorites =
    firebaseEnabled && account ? (mine?.favorites ?? []) : (savedFavorites[favoriteKey] ?? []);
  const menu = firebaseEnabled ? liveMenu : demoMenu;
  const orders = firebaseEnabled
    ? [...liveOrders].sort((a, b) => b.created.localeCompare(a.created))
    : demoOrders;
  const reservations = firebaseEnabled ? liveReservations : demoReservations;
  const reviews = firebaseEnabled ? liveReviews : demoReviews;
  const records = firebaseEnabled ? { ...liveRecords, ...posConfig } : demoRecords;
  const AuthPage = firebaseEnabled ? FirebaseAuth : Auth;

  async function save(change: Promise<unknown>) {
    try {
      await change;
      return true;
    } catch (error) {
      tell(firebaseMessage(error, error instanceof Error ? error.message : undefined));
      return false;
    }
  }
  const setMenu = (next: Dish[]) =>
    firebaseEnabled ? void save(writeMenu(next)) : setDemoMenu(next);
  const setOrders = (next: Order[]) =>
    firebaseEnabled ? save(writeOrders(next)) : setDemoOrders(next);
  const setReservations = (next: Reservation[]) =>
    firebaseEnabled ? save(writeReservations(next)) : setDemoReservations(next);
  const setReviews = (next: Review[]) =>
    firebaseEnabled ? save(writeReviews(next)) : setDemoReviews(next);
  const setRecords = (next: Record<string, RecordRow[]>) =>
    firebaseEnabled ? save(writeRecords(next)) : setDemoRecords(next);
  function setAccounts(next: Account[]) {
    if (!firebaseEnabled) {
      setDemoUsers(next);
      return;
    }
    const current = next.find((row) => row.email === account?.email);
    if (current && account && (current.name !== account.name || current.phone !== account.phone))
      void save(firebaseSaveProfile(current));
    if (isAdmin)
      for (const user of next) {
        const old = accounts.find((row) => row.email === user.email);
        if (old && user.email !== account?.email && old.roles.join() !== user.roles.join())
          void save(firebaseSetStaff(user.email, user.roles));
      }
  }

  useEffect(() => {
    function update() {
      setPath(route());
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  useEffect(() => {
    if (!toast.message) return;
    const timer = setTimeout(() => setToast({ message: "", time: 0 }), 3800);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    document.title =
      path === "/"
        ? "FoodSense | Scan. Order. Dine."
        : (path.split("/").filter(Boolean).pop() ?? "")
            .split("-")
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join(" ") + " | FoodSense";
  }, [path]);

  function go(target: string) {
    if (target !== path) window.location.hash = target;
  }
  function tell(message: string) {
    setToast({ message, time: Date.now() });
  }
  function signIn(person: Account, role: Role, remember: boolean, destination?: string) {
    if (!person.roles.includes(role)) return;
    const next = { email: person.email, role };
    setLocal(remember ? next : null);
    setTemporary(remember ? null : next);
    go(destination ?? homeFor(role));
  }
  async function signOut() {
    const fromAdmin = member?.role === "Admin";
    if (firebaseEnabled && !(await save(firebaseLogout()))) return;
    setLocal(null);
    setTemporary(null);
    setTable("");
    setCart([]);
    sessionStorage.removeItem("foodsense-coupon");
    sessionStorage.removeItem("foodsense-receipts");
    go(fromAdmin ? "/admin-login" : "/login");
    tell("You have been logged out.");
  }
  async function advance(order: Order, status: Status) {
    const current = orders.find((o) => o.id === order.id);
    if (!current || !member) return;
    const role = member.role;
    if (current.pos) {
      await save(posAction({ kind: "status", id: current.id, from: current.status, to: status }));
      return;
    }
    const next = progress[progress.indexOf(current.status as (typeof progress)[number]) + 1];
    const allowed =
      role === "Admin" ||
      (role === "Chef" && ["Pending", "Confirmed", "Preparing"].includes(current.status)) ||
      (role === "Waiter" &&
        ["Ready", "Served"].includes(current.status) &&
        current.type === "Dine-in");
    if (
      !allowed ||
      current.status === "Cancelled" ||
      (status === "Cancelled"
        ? role !== "Admin" ||
          current.paid ||
          !["Pending", "Confirmed", "Preparing"].includes(current.status)
        : status !== next)
    )
      return;
    const now = new Date();
    const rate = await setOrders(
      orders.map((o) =>
        o.id === current.id
          ? { ...o, status, history: [...o.history, { status, at: now.toISOString() }] }
          : o,
      ),
    );
    if (rate === false) return;
    const log = {
      id: crypto.randomUUID(),
      Action: status,
      Actor: member.email,
      Resource: current.id,
      Time: now.toLocaleString("en-PK", { timeZone: "Asia/Karachi" }),
    };
    if (!firebaseEnabled || role === "Admin")
      setRecords({ ...records, audit: [log, ...(records.audit ?? [])] });
    tell(current.id + " · " + status);
  }
  async function posAction(command: PosCommand, commandId: string = crypto.randomUUID()) {
    if (!member || !account || member.role === "Customer") throw new Error("Sign in with a staff account.");
    const request = { command, commandId, role: member.role };
    if (firebaseEnabled) return firebasePos(request);
    return demoPos({ uid: member.email.replace(/[^a-z0-9]/gi, "_"), name: account.name, role: member.role }, request,
      { orders, menu, records, setOrders: setDemoOrders, setRecords: setDemoRecords });
  }
  function toggleFavorite(id: string) {
    const has = favorites.includes(id);
    const next = has ? favorites.filter((d) => d !== id) : [...favorites, id];
    if (firebaseEnabled && account) {
      void save(firebaseSetFavorites(next));
      return;
    }
    setSavedFavorites({ ...savedFavorites, [favoriteKey]: next });
    tell(has ? "Removed from favorites." : "Saved to favorites.");
  }

  function screen() {
    if (required) {
      if (firebaseEnabled && !identity.ready)
        return (
          <PublicPage title="Checking your session…">
            <p role="status">Connecting to Firebase.</p>
          </PublicPage>
        );
      if (firebaseEnabled && (!member || (required !== "Admin" && member.role !== required)))
        return (
          <FirebaseAuth
            key={path}
            workspace={{ role: required, destination: id ? path : homeFor(required) }}
          />
        );
      if (!member && required === "Admin")
        return <AuthPage key={path} adminDestination={id ? path : "/admin/dashboard"} />;
      if (!member)
        return (
          <PublicPage
            title={
              path === "/session-expired" || session ? "Session expired" : "Sign in to continue"
            }
            description="Your workspace requires an active session."
          >
            <a className="btn solid" href="#/login">
              Log in
            </a>
          </PublicPage>
        );
      if (member.role !== required)
        return (
          <PublicPage
            title="Access denied"
            description="Your current role doesn’t have access to this workspace."
          >
            <a className="btn solid" href={"#" + homeFor(member.role)}>
              Return to Workspace
            </a>
            {required === "Admin" && (
              <a className="btn quiet ml-2" href="#/admin-login">
                Sign In as Admin
              </a>
            )}
          </PublicPage>
        );
      return required === "Customer" ? (
        <CustomerPortal key={id} section={id || "home"} />
      ) : (
        <Workspace key={required} role={required} section={id || homeFor(required).split("/")[2]} />
      );
    }
    if (path === "/") return <Landing />;
    if (path === "/admin-login") {
      return member?.role === "Admin" ? (
        <Workspace key="Admin" role="Admin" section="dashboard" />
      ) : (
        <AuthPage key={path} adminDestination="/admin/dashboard" />
      );
    }
    if (["login", "register", "forgot", "reset"].includes(root)) return <AuthPage key={path} />;
    if (root === "menu")
      return (
        <PublicPage
          title="Our menu"
          description="Pakistani favorites and fresh dishes cooked to order."
        >
          <Catalog />
        </PublicPage>
      );
    if (root === "dish") {
      const dish = menu.find((d) => d.id === id);
      return dish ? (
        <DishDetails key={id} dish={dish} />
      ) : (
        <PublicPage title="Dish unavailable">
          <Empty title="This dish is unavailable" text="Browse the menu for today’s options." />
          <a className="btn solid" href="#/menu">
            Browse Menu
          </a>
        </PublicPage>
      );
    }
    if (root === "cart" || root === "checkout")
      return <CartPage key={root} checkout={root === "checkout"} />;
    if (root === "reserve") return <ReservePage />;
    if (root === "qr") return <QrLanding key={id ?? "qr"} id={id} />;
    if ((root === "order" || root === "invoice") && id)
      return <OrderPage key={path} id={id} invoice={root === "invoice"} />;
    if (
      root === "session-expired" ||
      root === "access-denied" ||
      root === "500" ||
      root === "network-error"
    ) {
      const errors: Record<string, [string, string]> = {
        "session-expired": ["Session expired", "Sign in again to return to your workspace."],
        "access-denied": ["Access denied", "Your current role doesn’t have access to this screen."],
        "500": [
          "Something went wrong",
          "The page couldn’t load. Return to the homepage to continue.",
        ],
        "network-error": ["Connection interrupted", "Check your connection and try again."],
      };
      return (
        <PublicPage title={errors[root][0]} description={errors[root][1]}>
          <a className="btn solid" href={root === "session-expired" ? "#/login" : "#/"}>
            {root === "session-expired" ? "Log in" : "Back to Home"}
          </a>
        </PublicPage>
      );
    }
    return <InfoPage />;
  }
  return (
    <AppContext.Provider
      value={{
        path,
        go,
        tell,
        account,
        session: member,
        firebase: firebaseEnabled,
        uid: firebaseEnabled ? identity.uid : (member?.email.replace(/[^a-z0-9]/gi, "_") ?? ""),
        menuReady: !firebaseEnabled || menuReady,
        posAction,
        signIn,
        signOut,
        accounts,
        setAccounts,
        menu,
        setMenu,
        orders,
        setOrders,
        advance,
        reservations,
        setReservations,
        reviews,
        setReviews,
        cart,
        setCart,
        favorites,
        toggleFavorite,
        table,
        setTable,
        records,
        setRecords,
      }}
    >
      {screen()}
      {toast.message && (
        <div className="toast" role="status">
          <Icon name="check" size={19} />
          {toast.message}
          <button
            aria-label="Dismiss notification"
            onClick={() => setToast({ message: "", time: 0 })}
          >
            <Icon name="close" size={17} />
          </button>
        </div>
      )}
    </AppContext.Provider>
  );
}
