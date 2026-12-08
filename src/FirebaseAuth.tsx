import { useState } from "react";
import type { FormEvent } from "react";
import {
  firebaseLogin,
  firebaseLogout,
  firebaseMessage,
  firebaseRegister,
  firebaseReset,
  firebaseVerifyEmail,
} from "./firebase";
import { useApp } from "./store";
import type { Account, Role } from "./data";
import { Icon, Logo } from "./ui";

export default function FirebaseAuth({
  adminDestination,
  workspace,
}: {
  adminDestination?: string;
  workspace?: { role: Role; destination: string };
}) {
  const { path, session, signIn, tell } = useApp();
  const requested =
    workspace ??
    (adminDestination ? { role: "Admin" as const, destination: adminDestination } : undefined);
  const staff = requested && requested.role !== "Customer";
  const register = path === "/register";
  const reset = path === "/forgot" || path === "/reset";
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [verify, setVerify] = useState(false);
  const [sendingVerification, setSendingVerification] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState("");
  const [complete, setComplete] = useState(false);
  const [verified, setVerified] = useState<Account>();
  const [remember, setRemember] = useState(false);
  const [visible, setVisible] = useState(false);
  const title = verified
    ? "Select your role"
    : requested
      ? requested.role + " sign-in"
      : register
        ? "Create an account"
        : reset
          ? "Reset password"
          : "Welcome back!";
  function finish(person: Account, role: Role) {
    signIn(person, role, remember, requested?.destination);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) return;
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get("email")).trim().toLowerCase();
    const password = String(fields.get("password") ?? "");
    setError("");
    setVerify(false);
    setVerificationStatus("");
    setWorking(true);
    try {
      if (reset) {
        await firebaseReset(email);
        setComplete(true);
        return;
      }
      if (register) {
        const person = await firebaseRegister(
          String(fields.get("name")).trim() || email.split("@")[0],
          email,
          password,
        );
        try {
          await firebaseVerifyEmail();
          tell("Verification email sent. Open the link in your inbox to verify your email.");
        } catch (error) {
          tell(firebaseMessage(error, "Account created. Open My Profile to resend verification."));
        }
        finish(person, "Customer");
        return;
      }
      const { account, verified: emailVerified } = await firebaseLogin(email, password, remember);
      if (requested) {
        if (!account.roles.includes(requested.role)) {
          if (staff && !emailVerified) {
            setVerify(true);
            setError(
              requested.role === "Admin"
                ? "Verify your email before signing in as an administrator."
                : "Verify your email and ask your FoodSense administrator to assign your " +
                    requested.role +
                    " role.",
            );
          } else {
            await firebaseLogout();
            setError(
              staff
                ? "Ask your FoodSense administrator to assign the " +
                    requested.role +
                    " role to this email."
                : "Sign in with your FoodSense customer account.",
            );
          }
          return;
        }
        finish(account, requested.role);
        return;
      }
      if (account.roles.length === 1) finish(account, account.roles[0]);
      else setVerified(account);
    } catch (error) {
      setError(firebaseMessage(error));
    } finally {
      setWorking(false);
    }
  }
  async function sendVerification() {
    setSendingVerification(true);
    setError("");
    setVerificationStatus("");
    try {
      const sent = await firebaseVerifyEmail();
      setVerificationStatus(
        sent
          ? "Verification email sent. Open the link in your inbox, then sign in again."
          : "Your email is verified. Sign in again to continue.",
      );
    } catch (error) {
      setError(firebaseMessage(error, "The verification email could not be sent. Try again."));
    } finally {
      setSendingVerification(false);
    }
  }
  return (
    <div className="auth-layout">
      <div className="auth-photo">
        <img src="/food/interior.jpg" alt="FoodSense restaurant" />
        <div>
          <a href="#/">
            <Logo />
          </a>
          <h2>{staff ? "Restaurant operations" : "Scan. Order. Dine."}</h2>
        </div>
      </div>
      <main className="auth-main">
        <a className="back-link" href="#/">
          ← Back to FoodSense
        </a>
        <div className="auth-form">
          <Logo />
          <h1>{title}</h1>
          <p>
            {requested
              ? staff
                ? "Sign in with the account assigned to the " + requested.role + " dashboard."
                : "Sign in to see your orders, reservations and favorites."
              : register
                ? "Register as a FoodSense customer."
                : reset
                  ? "Enter your email to receive a password reset link."
                  : "Sign in to your FoodSense account."}
          </p>
          {complete ? (
            <div className="notice" role="status">
              Check your email for a password reset link.
            </div>
          ) : verified ? (
            <div className="role-grid">
              {verified.roles.map((role) => (
                <button
                  className="card role-card"
                  key={role}
                  onClick={() => finish(verified, role)}
                >
                  <Icon name="users" />
                  <strong>{role}</strong>
                  <Icon name="arrow" size={15} />
                </button>
              ))}
            </div>
          ) : (
            <form className="stack" onSubmit={submit}>
              {register && (
                <label>
                  Full name
                  <input name="name" required autoComplete="name" />
                </label>
              )}
              <label>
                Email
                <input
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                />
              </label>
              {!reset && (
                <label>
                  Password
                  <span className="password-wrap">
                    <input
                      name="password"
                      type={visible ? "text" : "password"}
                      minLength={register ? 8 : undefined}
                      required
                      autoComplete={register ? "new-password" : "current-password"}
                    />
                    <button
                      type="button"
                      aria-label={visible ? "Hide password" : "Show password"}
                      onClick={() => setVisible(!visible)}
                    >
                      <Icon name="eye" />
                    </button>
                  </span>
                </label>
              )}
              {!register && !reset && (
                <div className="auth-options">
                  <label>
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                    />{" "}
                    Remember me
                  </label>
                  <a href="#/forgot">Forgot password?</a>
                </div>
              )}
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              {!error && requested && session && session.role !== requested.role && (
                <p className="notice">
                  You are signed in as {session.role}. Use your {requested.role} account to open
                  this dashboard.
                </p>
              )}
              {verificationStatus && (
                <p className="notice" role="status">
                  {verificationStatus}
                </p>
              )}
              <button className="btn solid" disabled={working || sendingVerification}>
                {working
                  ? "Please wait…"
                  : register
                    ? "Register"
                    : reset
                      ? "Send Reset Link"
                      : requested
                        ? "Sign In to " + requested.role
                        : "Log in"}
              </button>
              {verify && (
                <button
                  type="button"
                  className="btn quiet"
                  onClick={sendVerification}
                  disabled={sendingVerification}
                >
                  {sendingVerification
                    ? "Sending…"
                    : verificationStatus
                      ? "Resend Verification Email"
                      : "Send Verification Email"}
                </button>
              )}
            </form>
          )}
          <p className="auth-foot">
            {register || reset ? (
              <a href="#/login">Return to login</a>
            ) : (
              <>
                <a href="#/register">Create an account</a>
                {staff ? (
                  <>
                    {" "}
                    · <a href="#/login">Customer sign-in</a>
                  </>
                ) : null}
              </>
            )}
          </p>
        </div>
      </main>
    </div>
  );
}
