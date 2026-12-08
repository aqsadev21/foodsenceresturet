import { initializeApp } from "firebase/app";
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  onIdTokenChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import type { User } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getFirestore,
  onSnapshot,
  query,
  setDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { useEffect, useState } from "react";
import type { Account, Role } from "./data";

const env = import.meta.env;
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: env.VITE_FIREBASE_APP_ID as string | undefined,
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID as string | undefined,
};
const app =
  config.apiKey && config.authDomain && config.projectId && config.appId
    ? initializeApp(config)
    : null;
const auth = app ? getAuth(app) : null;
const db = app ? getFirestore(app) : null;
export const firebaseEnabled = !!app;

if (
  app &&
  config.measurementId &&
  import.meta.env.PROD &&
  !["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname)
) {
  void import("firebase/analytics")
    .then(async ({ getAnalytics, isSupported }) => {
      if (await isSupported()) getAnalytics(app);
    })
    .catch(() => {
      // Analytics availability must not interrupt ordering or authentication.
    });
}

const staffRoles: Role[] = ["Admin", "Chef", "Waiter"];
const publicRecordKeys = ["table-records", "areas", "taxes", "coupons"];

export function firebaseMessage(
  error: unknown,
  fallback = "Firebase could not complete the request. Try again.",
) {
  const code = (error as { code?: string } | null)?.code;
  if (
    code === "auth/invalid-credential" ||
    code === "auth/wrong-password" ||
    code === "auth/user-not-found"
  )
    return "The email or password is incorrect.";
  if (code === "auth/email-already-in-use")
    return "An account already uses this email. Sign in or reset the password.";
  if (code === "auth/weak-password") return "Choose a stronger password.";
  if (code === "auth/too-many-requests") return "Too many attempts. Try again in a few minutes.";
  if (code === "auth/quota-exceeded")
    return "Firebase’s email limit has been reached. Try again later.";
  if (code === "auth/network-request-failed") return "Check your connection, then try again.";
  if (code === "auth/user-token-expired") return "Sign in again before requesting another email.";
  if (code === "permission-denied") return "This account does not have permission for that change.";
  return fallback;
}

type Identity = { uid: string; account: Account | undefined; ready: boolean; error?: string };
const emptyIdentity: Identity = { uid: "", account: undefined, ready: !firebaseEnabled };
type CloudProfile = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  roles?: Role[];
  favorites?: string[];
};

function roleGrant(email: string) {
  return doc(db!, "staffAccess", email.toLowerCase());
}

async function readAccount(user: User): Promise<Account | undefined> {
  if (!db || !user.email || user.isAnonymous) return undefined;
  const email = user.email.toLowerCase();
  const [profile, grant] = await Promise.all([
    getDoc(doc(db, "profiles", user.uid)),
    user.emailVerified ? getDoc(roleGrant(email)) : null,
  ]);
  const saved = profile.data() as CloudProfile | undefined;
  const granted: unknown = grant?.data()?.roles;
  const roles = Array.isArray(granted) ? staffRoles.filter((role) => granted.includes(role)) : [];
  return {
    email,
    name: saved?.name || user.displayName || email.split("@")[0],
    phone: saved?.phone,
    roles: roles.length ? roles : ["Customer"],
    password: "",
  };
}

export function useFirebaseIdentity() {
  const [identity, setIdentity] = useState(emptyIdentity);
  useEffect(() => {
    if (!auth) return;
    let version = 0;
    const stop = onIdTokenChanged(auth, async (user) => {
      const current = ++version;
      try {
        const account = user ? await readAccount(user) : undefined;
        if (current === version) setIdentity({ uid: user?.uid ?? "", account, ready: true });
      } catch (error) {
        if (current === version)
          setIdentity({ uid: "", account: undefined, ready: true, error: firebaseMessage(error) });
      }
    });
    return () => {
      version++;
      stop();
    };
  }, []);
  return identity;
}

export async function firebaseLogin(email: string, password: string, remember: boolean) {
  await setPersistence(auth!, remember ? browserLocalPersistence : browserSessionPersistence);
  const { user } = await signInWithEmailAndPassword(auth!, email, password);
  return { account: (await readAccount(user))!, verified: user.emailVerified };
}
export async function firebaseRegister(name: string, email: string, password: string) {
  await setPersistence(auth!, browserSessionPersistence);
  const { user } = await createUserWithEmailAndPassword(auth!, email, password);
  await updateProfile(user, { displayName: name });
  await setDoc(doc(db!, "profiles", user.uid), { name, email, phone: "" });
  return (await readAccount(user))!;
}
export async function firebaseReset(email: string) {
  await sendPasswordResetEmail(auth!, email);
}
export async function firebaseVerifyEmail() {
  const user = auth?.currentUser;
  if (!user?.email || user.isAnonymous) throw new Error("Sign in with your email first.");
  if (user.emailVerified) return false;
  await sendEmailVerification(user);
  return true;
}
export async function firebaseLogout() {
  if (auth) await signOut(auth);
}
export async function firebaseSaveProfile(next: Account) {
  const user = auth?.currentUser;
  if (!user || user.isAnonymous) throw new Error("Sign in first.");
  await setDoc(
    doc(db!, "profiles", user.uid),
    { name: next.name, email: next.email, phone: next.phone ?? "" },
    { merge: true },
  );
  await updateProfile(user, { displayName: next.name });
}
export async function firebaseSetStaff(email: string, roles: Role[]) {
  await setDoc(roleGrant(email), { roles: roles.filter((role) => staffRoles.includes(role)) });
}
async function writeIdentity() {
  await auth!.authStateReady();
  if (auth!.currentUser) return auth!.currentUser;
  await setPersistence(auth!, browserSessionPersistence);
  return (await signInAnonymously(auth!)).user;
}

type Scope =
  | { kind: "public" }
  | { kind: "staff"; uid: string }
  | { kind: "owner"; uid: string }
  | { kind: "off" };
export type CloudRow = { id: string; ownerUid?: string };

export function useFirebaseRows<T extends CloudRow>(
  key: string,
  scope: Scope,
  report: (message: string) => void,
) {
  const owner = scope.kind === "owner" ? scope.uid : "";
  const uid = scope.kind === "owner" || scope.kind === "staff" ? scope.uid : "";
  const space = scope.kind + ":" + uid;
  const [state, setState] = useState<{ space: string; rows: T[] }>({ space: "", rows: [] });
  useEffect(() => {
    if (!db || scope.kind === "off") return;
    const source = collection(db, key);
    const view = owner ? query(source, where("ownerUid", "==", owner)) : source;
    return onSnapshot(
      view,
      (snapshot) => {
        setState({
          space,
          rows: snapshot.docs.map((item) => ({ ...item.data(), id: item.id }) as T),
        });
      },
      (error) => {
        setState({ space, rows: [] });
        report(firebaseMessage(error));
      },
    );
  }, [key, scope.kind, owner, space]);
  const rows = state.space === space ? state.rows : [];
  async function write(next: T[]) {
    const user = await writeIdentity();
    const batch = writeBatch(db!);
    const byId = new Map(rows.map((row) => [row.id, row]));
    const nextIds = new Set(next.map((row) => row.id));
    const owned = ["orders", "reservations", "reviews"].includes(key);
    for (const row of next) {
      const old = byId.get(row.id);
      if (old && JSON.stringify(old) === JSON.stringify(row)) continue;
      const record = owned ? { ...row, ownerUid: row.ownerUid ?? old?.ownerUid ?? user.uid } : row;
      batch.set(doc(db!, key, row.id), record);
    }
    for (const old of rows) if (!nextIds.has(old.id)) batch.delete(doc(db!, key, old.id));
    await batch.commit();
  }
  return [rows, write] as const;
}

export function useFirebaseRecords(
  isAdmin: boolean,
  uid: string,
  report: (message: string) => void,
) {
  type Row = { id: string } & Record<string, string>;
  const [open, saveOpen] = useFirebaseRows<{ id: string; rows: Row[] }>(
    "restaurantPublic",
    { kind: "public" },
    report,
  );
  const [privateDocs, savePrivate] = useFirebaseRows<{ id: string; rows: Row[] }>(
    "restaurantPrivate",
    isAdmin ? { kind: "staff", uid } : { kind: "off" },
    report,
  );
  const records = Object.fromEntries([...open, ...privateDocs].map((doc) => [doc.id, doc.rows]));
  function save(next: Record<string, Row[]>) {
    const docs = Object.entries(next).map(([id, rows]) => ({ id, rows }));
    return Promise.all([
      saveOpen(docs.filter((row) => publicRecordKeys.includes(row.id))),
      savePrivate(docs.filter((row) => !publicRecordKeys.includes(row.id))),
    ]);
  }
  return [records, save] as const;
}

export function useFirebaseProfiles(
  identity: Identity,
  isAdmin: boolean,
  report: (message: string) => void,
) {
  const [list] = useFirebaseRows<CloudProfile>(
    "profiles",
    isAdmin ? { kind: "staff", uid: identity.uid } : { kind: "off" },
    report,
  );
  const [profile, setProfile] = useState<CloudProfile | null>(null);
  useEffect(() => {
    if (!db || !identity.uid || !identity.account) return;
    return onSnapshot(
      doc(db, "profiles", identity.uid),
      (snapshot) => {
        setProfile(
          snapshot.exists() ? ({ ...snapshot.data(), id: snapshot.id } as CloudProfile) : null,
        );
      },
      (error) => report(firebaseMessage(error)),
    );
  }, [identity.uid, identity.account?.email]);
  const mine = identity.uid === profile?.id ? profile : null;
  const [grants] = useFirebaseRows<{ id: string; roles: Role[] }>(
    "staffAccess",
    isAdmin ? { kind: "staff", uid: identity.uid } : { kind: "off" },
    report,
  );
  const accounts: Account[] = list.map((item) => {
    const roles = grants.find((grant) => grant.id === item.email)?.roles;
    return {
      name: item.name,
      email: item.email,
      phone: item.phone,
      roles: roles?.length ? roles : ["Customer"],
      password: "",
    };
  });
  return { accounts, mine };
}

export async function firebaseSetFavorites(favorites: string[]) {
  const user = auth?.currentUser;
  if (!user || user.isAnonymous) throw new Error("Sign in to save favorites.");
  await setDoc(doc(db!, "profiles", user.uid), { favorites }, { merge: true });
}
