import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { categories, categoryLabel, demoAccounts, matchesMenuCategory, money } from "./data";
import type { Account, Dish, Role } from "./data";
import { homeFor, useApp } from "./store";
import { Empty, Icon, Logo } from "./ui";
import type { IconName } from "./ui";

export const categoryIcons: Record<string, IconName> = {
  BBQ: "fire",
  Rice: "rice",
  Burgers: "burger",
  Pizza: "pizza",
  Karahi: "chef",
  "Chinese Food": "rice",
};
const publicLinks = [
  ["Home", "/"],
  ["Menu", "/menu"],
  ["Reservations", "/reserve"],
  ["About", "/about"],
  ["Contact", "/contact"],
  ["Admin Portal", "/admin-login"],
];

export function PublicHeader({ landing = false }: { landing?: boolean }) {
  const { path, session, go, cart } = useApp();
  const accountPath = session ? homeFor(session.role) : "/login";
  const accountLabel = session ? "My workspace" : "Log in";
  const [open, setOpen] = useState(false);
  const count = cart.reduce((sum, line) => sum + line.quantity, 0);
  return (
    <header className={`public-header ${landing ? "on-hero" : ""}`}>
      <div className="site-width public-nav">
        <a href="#/" aria-label="FoodSense home">
          <Logo />
        </a>
        <nav aria-label="Main navigation" className={open ? "open" : ""}>
          {publicLinks.map(([label, url]) => (
            <a
              key={url}
              href={"#" + url}
              onClick={() => setOpen(false)}
              aria-current={path === url ? "page" : undefined}
            >
              {label}
            </a>
          ))}
          <a className="nav-account-mobile" href={"#" + accountPath} onClick={() => setOpen(false)}>
            {accountLabel}
          </a>
        </nav>
        <div className="nav-actions">
          <button
            className="public-cart nav-icon"
            aria-label={`Cart, ${count} items`}
            onClick={() => go("/cart")}
          >
            <Icon name="bag" size={19} />
            {count > 0 && <b>{count}</b>}
          </button>
          <a className="nav-login" href={"#" + accountPath}>
            {accountLabel}
          </a>
          {!session && (
            <a className="btn solid nav-register" href="#/register">
              Register <Icon name="arrow" size={15} />
            </a>
          )}
          <button
            className="mobile-nav-button nav-icon"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <Icon name={open ? "close" : "menu"} />
          </button>
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-width">
        <div className="site-footer-grid">
          <div>
            <a href="#/">
              <Logo />
            </a>
            <p>Scan. Order. Dine.</p>
          </div>
          <div>
            <strong>Explore</strong>
            <a href="#/menu">Our menu</a>
            <a href="#/reserve">Reservations</a>
            <a href="#/about">About FoodSense</a>
          </div>
          <div>
            <strong>Visit us</strong>
            <a href="#/locations">Gulberg & DHA, Lahore</a>
            <a href="tel:+924235755321">+92 42 3575 5321</a>
            <a href="mailto:hello@foodsense.example">hello@foodsense.example</a>
          </div>
          <div>
            <strong>In the restaurant?</strong>
            <a href="#/qr">
              Open table ordering <Icon name="qr" size={15} />
            </a>
            <a href="#/contact">Contact us</a>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} FoodSense</span>
          <div>
            <a href="#/privacy">Privacy</a>
            <a href="#/terms">Terms</a>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function DishCard({ dish }: { dish: Dish }) {
  const { favorites, toggleFavorite, go } = useApp();
  const liked = favorites.includes(dish.id);
  return (
    <article className="dish-card">
      <div className="dish-picture">
        <a href={"#/dish/" + dish.id} aria-label={"View " + dish.name}>
          <img src={dish.image} alt={dish.name} loading="lazy" />
        </a>
        <button
          className={"favorite-button " + (liked ? "selected" : "")}
          aria-label={liked ? "Remove from favorites" : "Save to favorites"}
          aria-pressed={liked}
          onClick={() => toggleFavorite(dish.id)}
        >
          <Icon name="heart" size={18} />
        </button>
      </div>
      <div className="dish-content">
        <div className="dish-meta">
          <span>{categoryLabel(dish.category)}</span>
          <span>
            <Icon name="star" size={14} />
            {dish.rating.toFixed(1)}
          </span>
        </div>
        <h3>
          <a href={"#/dish/" + dish.id}>{dish.name}</a>
        </h3>
        <p>{dish.description}</p>
        <div className="dish-bottom">
          <strong>{money(dish.sizes[0].price)}</strong>
          <button
            className="btn add-dish"
            disabled={!dish.available}
            onClick={() => go("/dish/" + dish.id)}
          >
            {dish.available ? (
              <>
                <Icon name="plus" size={16} /> Add
              </>
            ) : (
              "Unavailable"
            )}
          </button>
        </div>
      </div>
    </article>
  );
}

export function Landing() {
  const { menu, reviews } = useApp();
  const [category, setCategory] = useState("All dishes");
  const selected = menu
    .filter((d) => d.available && (category === "All dishes" || matchesMenuCategory(category, d.category)))
    .slice(0, 4);
  return (
    <div className="public-page landing">
      <div className="landing-top">
        <PublicHeader landing />
        <section className="landing-hero">
          <img
            className="hero-photo"
            src="/foodsense-hero.png"
            alt="Grilled chicken tikka, biryani and naan served with fresh chutneys"
            fetchPriority="high"
          />
          <div className="hero-shade" />
          <div className="site-width hero-layout">
            <div className="landing-copy">
              <div className="hero-location">
                <Icon name="pin" size={15} /> GULBERG, LAHORE
              </div>
              <h1>
                Delicious Food
                <br />
                at Your <em>Table.</em>
              </h1>
              <p>Scan, Order, Dine — A Smarter Restaurant Experience.</p>
              <div className="hero-buttons">
                <a className="btn solid" href="#/menu">
                  View Menu <Icon name="arrow" size={17} />
                </a>
                <a className="btn hero-outline" href="#/reserve">
                  <Icon name="calendar" size={18} /> Reserve a Table
                </a>
              </div>
              <div className="hero-rating">
                <Icon name="star" size={16} />
                <strong>4.9</strong>
                <span>Guest rating</span>
                <i />
                <span>Made fresh to order</span>
              </div>
            </div>
          </div>
        </section>
      </div>
      <div className="benefit-band">
        <div className="site-width benefit-grid">
          {(
            [
              ["qr", "QR Table Ordering", "Scan the code at your table"],
              ["chef", "Made Fresh", "Pakistani favorites, cooked to order"],
              ["calendar", "Easy Reservations", "Book your table in minutes"],
            ] as const
          ).map(([icon, title, copy]) => (
            <div className="benefit" key={title}>
              <span>
                <Icon name={icon} size={22} />
              </span>
              <div>
                <strong>{title}</strong>
                <small>{copy}</small>
              </div>
            </div>
          ))}
        </div>
      </div>
      <main>
        <section className="site-width signature" id="featured">
          <div className="public-section-head">
            <div>
              <h2>From our kitchen</h2>
              <p>House favorites, fresh off the grill and straight from the stove.</p>
            </div>
            <a className="btn quiet" href="#/menu">
              View Full Menu <Icon name="arrow" size={17} />
            </a>
          </div>
          <div className="category-row" aria-label="Featured dish categories">
            {[
              "All dishes",
              ...categories.filter((c) => menu.some((d) => d.available && matchesMenuCategory(c, d.category))),
            ].map((c) => (
              <button
                key={c}
                className={category === c ? "active" : ""}
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
              >
                <Icon name={categoryIcons[c] || "grid"} size={17} />
                {categoryLabel(c)}
              </button>
            ))}
          </div>
          {selected.length ? (
            <div className="dish-grid">
              {selected.map((dish) => (
                <DishCard key={dish.id} dish={dish} />
              ))}
            </div>
          ) : (
            <Empty title="No dishes available" text="Try another category." />
          )}
        </section>
        <section className="how-section">
          <div className="site-width">
            <div className="public-section-head">
              <div>
                <h2>Order from your table</h2>
                <p>Your table’s QR code takes you straight to the menu.</p>
              </div>
              <a className="btn quiet" href="#/qr">
                Try Table Ordering <Icon name="qr" size={17} />
              </a>
            </div>
            <div className="how-grid">
              {(
                [
                  [
                    "qr",
                    "Scan the code",
                    "Use your phone camera to scan the QR code at your table.",
                  ],
                  [
                    "bag",
                    "Build your order",
                    "Choose your dishes and send your order straight to the kitchen.",
                  ],
                  [
                    "chef",
                    "Enjoy your meal",
                    "Follow your order as the kitchen prepares it and your waiter brings it over.",
                  ],
                ] as const
              ).map(([icon, title, copy]) => (
                <article className="card how-card" key={title}>
                  <Icon name={icon} size={25} />
                  <h3>{title}</h3>
                  <p>{copy}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section className="site-width signature">
          <div className="public-section-head">
            <div>
              <h2>From our guests</h2>
              <p>What diners are saying about FoodSense.</p>
            </div>
          </div>
          <div className="how-grid">
            {reviews.slice(0, 3).map((review) => (
              <article className="card how-card" key={review.id}>
                <div className="review-stars" aria-label={review.rating + " out of 5 stars"}>
                  {Array.from({ length: review.rating }, (_, i) => (
                    <Icon name="star" size={15} key={i} />
                  ))}
                </div>
                <blockquote>“{review.text}”</blockquote>
                <strong>{review.name}</strong>
              </article>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

export function PublicPage({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="public-page">
      <PublicHeader />
      <main className="site-width interior-page">
        <div className="interior-title">
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {children}
      </main>
      <Footer />
    </div>
  );
}

const info: Record<string, { title: string; description: string; lines: string[] }> = {
  "/about": {
    title: "About FoodSense",
    description: "Pakistani hospitality, made easy.",
    lines: [
      "From flame-grilled tikka to slow-cooked karahi, our kitchen serves the dishes we grew up sharing.",
      "Join us in Lahore for lunch with friends, a family dinner, or a quick takeaway.",
    ],
  },
  "/contact": {
    title: "Contact us",
    description: "Get in touch with our restaurant team.",
    lines: [
      "Call +92 42 3575 5321.",
      "Email hello@foodsense.example.",
      "Open daily from 12:00 PM to 11:00 PM.",
    ],
  },
  "/locations": {
    title: "Restaurant locations",
    description: "Find your nearest FoodSense in Lahore.",
    lines: [
      "Gulberg · Main Boulevard, Gulberg III, Lahore",
      "DHA · Phase 5 Commercial Area, Lahore",
      "Both locations serve lunch and dinner daily.",
    ],
  },
  "/privacy": {
    title: "Privacy policy",
    description: "FoodSense prototype data",
    lines: [
      "The prototype stores account and activity data in this browser for demonstrations.",
      "Use sample details when placing demo orders or making reservations. Browser storage can be cleared from your browser settings.",
    ],
  },
  "/terms": {
    title: "Terms and conditions",
    description: "FoodSense prototype use",
    lines: [
      "Menu prices and availability are sample data. Orders and reservations are simulated.",
      "Demo payment methods do not process real transactions.",
    ],
  },
};
export function InfoPage() {
  const { path, firebase } = useApp();
  const page =
    firebase && path === "/privacy"
      ? {
          title: "Privacy policy",
          description: "FoodSense account and ordering data",
          lines: [
            "Firebase Authentication handles account sign-in. FoodSense stores profile, order and reservation information in Cloud Firestore to operate your account and restaurant service.",
            "Your cart is kept in your current browser session. Restaurant staff can only access service records permitted for their role. The hosted website uses Firebase Analytics to measure site usage.",
          ],
        }
      : info[path];
  if (!page)
    return (
      <PublicPage title="Page not found">
        <Empty title="This page is unavailable" text="Return to the restaurant homepage." />
        <a className="btn solid" href="#/">
          Back to Home
        </a>
      </PublicPage>
    );
  return (
    <PublicPage title={page.title} description={page.description}>
      <div className="info-split">
        <div className="card text-card">
          {page.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
          {["/about", "/locations", "/contact"].includes(path) && (
            <a className="btn solid" href="#/reserve">
              Reserve a Table <Icon name="arrow" size={17} />
            </a>
          )}
        </div>
        {["/about", "/locations", "/contact"].includes(path) && (
          <img src="/food/interior.jpg" alt="FoodSense dining room" />
        )}
      </div>
    </PublicPage>
  );
}

export function Auth({ adminDestination }: { adminDestination?: string } = {}) {
  const { path, accounts, setAccounts, signIn, go, tell } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState("");
  const [verified, setVerified] = useState<Account>();
  const [resetEmail, setResetEmail] = useState("");
  const register = path === "/register";
  const forgot = path === "/forgot";
  const reset = path === "/reset";
  const title = adminDestination
    ? "Admin sign-in"
    : register
      ? "Create an account"
      : forgot
        ? "Forgot password?"
        : reset
          ? "Reset password"
          : verified
            ? "Select your role"
            : "Welcome back!";
  function login(person: Account, role: Role) {
    signIn(person, role, remember, adminDestination);
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const normalized = email.trim().toLowerCase();
    const found = accounts.find((a) => a.email === normalized);
    setError("");
    if (forgot) {
      tell("Demo reset link is ready.");
      setResetEmail(normalized);
      return;
    }
    if (reset) {
      const old = String(values.get("current"));
      if (!found || found.password !== old) {
        setError("Enter your current demo password to confirm this reset.");
        return;
      }
      setAccounts(accounts.map((a) => (a.email === normalized ? { ...a, password } : a)));
      tell("Password updated. You can now sign in.");
      go("/login");
      return;
    }
    if (register) {
      if (found) {
        setError("This email already has an account.");
        return;
      }
      const person: Account = {
        name: String(values.get("name")).trim(),
        email: normalized,
        password,
        roles: ["Customer"],
      };
      setAccounts([...accounts, person]);
      login(person, "Customer");
      return;
    }
    if (!found || found.password !== password) {
      setError("The email or password is incorrect.");
      return;
    }
    if (adminDestination) {
      if (!found.roles.includes("Admin")) {
        setError("This account does not have administrator access.");
        return;
      }
      login(found, "Admin");
      return;
    }
    if (found.roles.length === 1) login(found, found.roles[0]);
    else setVerified(found);
  }
  return (
    <div className="auth-layout">
      <div className="auth-photo">
        <img src="/food/interior.jpg" alt="Warmly lit FoodSense restaurant" />
        <div>
          <a href="#/">
            <Logo />
          </a>
          <h2>{adminDestination ? "Restaurant operations" : "Scan. Order. Dine."}</h2>
          <p>
            {adminDestination
              ? "Orders, menus, reservations, and inventory."
              : "Pakistani food, warm hospitality."}
          </p>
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
            {verified
              ? "Continue with one of your assigned roles."
              : adminDestination
                ? "Sign in with an administrator account to manage FoodSense."
                : register
                  ? "Register as a FoodSense customer."
                  : forgot
                    ? "Enter your account email to start a demo reset."
                    : reset
                      ? "Verify your account and choose a new password."
                      : "Sign in to your FoodSense account."}
          </p>
          {verified ? (
            <div className="role-grid">
              {verified.roles.map((role) => (
                <button className="card role-card" key={role} onClick={() => login(verified, role)}>
                  <Icon
                    name={role === "Chef" ? "chef" : role === "Admin" ? "settings" : "users"}
                    size={24}
                  />
                  <strong>{role}</strong>
                  <Icon name="arrow" size={16} />
                </button>
              ))}
            </div>
          ) : (
            <form className="stack" onSubmit={submit}>
              {register && (
                <label>
                  Full name
                  <input name="name" required autoComplete="name" placeholder="Ayesha Malik" />
                </label>
              )}
              <label>
                Email
                <input
                  name="email"
                  type="email"
                  value={email}
                  required
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  placeholder="you@example.com"
                />
              </label>
              {reset && (
                <label>
                  Current demo password
                  <input name="current" required type="password" />
                </label>
              )}
              {!forgot && (
                <label>
                  {reset ? "New password" : "Password"}
                  <span className="password-wrap">
                    <input
                      name="password"
                      type={visible ? "text" : "password"}
                      required
                      minLength={register || reset ? 8 : undefined}
                      autoComplete={register || reset ? "new-password" : "current-password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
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
              {!register && !forgot && !reset && (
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
                <p role="alert" className="form-error">
                  {error}
                </p>
              )}
              {forgot && resetEmail && (
                <a className="btn quiet" href="#/reset">
                  Open demo reset <Icon name="arrow" />
                </a>
              )}
              <button className="btn solid" type="submit">
                {register
                  ? "Register"
                  : adminDestination
                    ? "Sign In to Admin"
                    : forgot
                      ? "Get demo reset link"
                      : reset
                        ? "Update password"
                        : "Log in"}
              </button>
            </form>
          )}
          {!verified && (
            <p className="auth-foot">
              {adminDestination ? (
                <a href="#/login">Customer and staff sign-in</a>
              ) : register ? (
                <>
                  Already registered? <a href="#/login">Log in</a>
                </>
              ) : forgot || reset ? (
                <a href="#/login">Return to login</a>
              ) : (
                <>
                  New to FoodSense? <a href="#/register">Register</a>
                </>
              )}
            </p>
          )}
          {!register && !forgot && !reset && !verified && (
            <div className="demo-box">
              <strong>{adminDestination ? "Admin demo account" : "Demo accounts"}</strong>
              <p>
                {adminDestination
                  ? "Fill in the sample credentials to try the admin dashboard."
                  : "Choose an account to fill in its sample credentials."}
              </p>
              <div>
                {demoAccounts
                  .filter((a) => !adminDestination || a.roles.includes("Admin"))
                  .map((a) => (
                    <button
                      key={a.email}
                      type="button"
                      className="btn quiet"
                      onClick={() => {
                        setEmail(a.email);
                        setPassword(a.password);
                        setError("");
                      }}
                    >
                      {adminDestination ? "Use Admin Demo" : a.roles[0]}
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
