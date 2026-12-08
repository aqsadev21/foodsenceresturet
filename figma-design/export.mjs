import fs from "node:fs/promises";
import { navigate, viewport, run, wait, end } from "./browser.mjs";

function readScreen() {
  const scrollHeight = Math.min(3100, document.documentElement.scrollHeight);
  const round = (value) => Math.round(value * 10) / 10;
  const pack = (rect) => [rect.x, rect.y, rect.width, rect.height].map(round);
  const color = (value) => {
    const digits = value?.match(/[\d.]+/g)?.map(Number);
    if (!digits || digits.length < 3 || digits[3] === 0) return null;
    return [
      "#" +
        digits
          .slice(0, 3)
          .map((n) => Math.round(n).toString(16).padStart(2, "0"))
          .join(""),
      digits[3] ?? 1,
    ];
  };
  const fonts = new Set();
  const rectOf = (element) => element.getBoundingClientRect();
  const layerName = (el) =>
    el.getAttribute("aria-label") ||
    el.className?.split?.(/\s+/)?.filter(Boolean).slice(0, 1).join(" ") ||
    el.tagName.toLowerCase();
  const rendered = (rect) =>
    rect.width >= 0.4 &&
    rect.height >= 0.4 &&
    rect.bottom >= 0 &&
    rect.top < scrollHeight &&
    rect.right >= 0 &&
    rect.left <= innerWidth;
  const range = document.createRange();
  const layers = [];
  function words(text, style) {
    const font = style.fontFamily.includes("Poppins") ? "Poppins" : "Inter";
    const weight = Number(style.fontWeight) || 400;
    const ink = color(style.color)?.[0] ?? "#111827";
    fonts.add(font + " " + weight);
    const lines = [];
    const raw = text.textContent;
    for (const match of raw.matchAll(/\S+/g)) {
      range.setStart(text, match.index);
      range.setEnd(text, match.index + match[0].length);
      const rect = range.getBoundingClientRect();
      if (!rendered(rect)) continue;
      const prior = lines[lines.length - 1];
      if (prior && Math.abs(prior.box[1] - rect.y) < 0.75) {
        prior.text += (match.index === prior.end ? "" : " ") + match[0];
        prior.box[2] = round(rect.right - prior.box[0]);
        prior.end = match.index + match[0].length;
      } else {
        lines.push({
          type: "text",
          text: match[0],
          box: pack(rect),
          font,
          weight,
          color: ink,
          size: parseFloat(style.fontSize),
          line: parseFloat(style.lineHeight) || 0,
          letter: parseFloat(style.letterSpacing) || 0,
          italic: style.fontStyle === "italic" || undefined,
          end: match.index + match[0].length,
        });
      }
    }
    return lines.map(({ end, ...line }) => line);
  }
  function svg(el) {
    const clone = el.cloneNode(true);
    const nodes = [el, ...el.querySelectorAll("*")];
    [clone, ...clone.querySelectorAll("*")].forEach((target, i) => {
      const style = getComputedStyle(nodes[i]);
      const tag = target.tagName;
      if (!["defs", "linearGradient", "title"].includes(tag))
        for (const key of [
          "fill",
          "stroke",
          "stroke-width",
          "stroke-linecap",
          "stroke-linejoin",
          "stop-color",
          "stop-opacity",
          "opacity",
        ]) {
          const val = style.getPropertyValue(key);
          if (!val) continue;
          if (key === "fill" && val.includes("url(")) continue;
          target.setAttribute(key, val);
        }
      target.removeAttribute("class");
    });
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", String(el.getBoundingClientRect().width));
    clone.setAttribute("height", String(el.getBoundingClientRect().height));
    return clone.outerHTML;
  }
  function visit(el, includeDialog = false) {
    if (el.matches("script,style,.sr-only,.toast") || (!includeDialog && el.tagName === "DIALOG"))
      return [];
    const style = getComputedStyle(el);
    const rect = rectOf(el);
    if (
      !rendered(rect) ||
      style.display === "none" ||
      style.visibility !== "visible" ||
      Number(style.opacity) === 0
    )
      return [];
    if (el.namespaceURI === "http://www.w3.org/2000/svg")
      return [{ type: "svg", name: "Icon / Chart", svg: svg(el), box: pack(rect) }];
    if (el.tagName === "IMG")
      return [
        {
          type: "image",
          name: el.alt || "Food photography",
          image: new URL(el.src).pathname,
          box: pack(rect),
          radius: parseFloat(style.borderTopLeftRadius) || 0,
        },
      ];
    const active = el.matches('a[href^="#"],button');
    const action = active
      ? el.getAttribute("href")?.slice(1) ||
        el.getAttribute("aria-label") ||
        el.textContent.trim() ||
        undefined
      : undefined;
    const fill = color(style.backgroundColor);
    const strokeColor = color(style.borderTopColor);
    const stroke =
      strokeColor && parseFloat(style.borderTopWidth) > 0
        ? [...strokeColor, parseFloat(style.borderTopWidth)]
        : undefined;
    const borderRadius = parseFloat(style.borderTopLeftRadius) || 0;
    const radius = Math.min(
      rect.width / 2,
      rect.height / 2,
      style.borderTopLeftRadius.includes("%")
        ? Math.min(rect.width, rect.height) / 2
        : borderRadius,
    );
    const gradient = el.classList.contains("hero-shade")
      ? innerWidth <= 620
        ? "mobile"
        : "desktop"
      : undefined;
    const donut = el.classList.contains("donut") || undefined;
    const clip =
      style.overflowX === "hidden" ||
      style.overflowX === "auto" ||
      style.overflowY === "hidden" ||
      style.overflowY === "auto";
    const frames = [...el.childNodes].flatMap((child) =>
      child.nodeType === Node.TEXT_NODE
        ? words(child, style)
        : child.nodeType === Node.ELEMENT_NODE
          ? visit(child, includeDialog)
          : [],
    );
    if (el.matches("input, textarea, select")) {
      const raw =
        el.tagName === "SELECT"
          ? el.selectedOptions[0]?.textContent
          : el.type === "password" && el.value
            ? "•".repeat(el.value.length)
            : el.value || el.placeholder;
      if (raw && el.type !== "checkbox" && el.type !== "file") {
        const size = parseFloat(style.fontSize);
        const line = size * 1.3;
        fonts.add("Inter 400");
        frames.unshift({
          type: "text",
          text: raw,
          box: [
            rect.x + 12,
            rect.y + (el.tagName === "TEXTAREA" ? 9 : (rect.height - line) / 2),
            Math.max(0, rect.width - 24),
            line,
          ],
          font: "Inter",
          weight: 400,
          color: "#515464",
          size,
          line,
        });
      }
    }
    const semantic =
      el.matches(
        "header,main,footer,nav,aside,section,article,form,label,dialog,table,tr,fieldset",
      ) ||
      Array.from(el.classList).some((name) =>
        /card|layout|panel|row|grid|wrap|actions|heading|head/.test(name),
      );
    if (!fill && !stroke && !radius && !active && !semantic && !clip && !gradient && !donut)
      return frames;
    return [
      {
        type: "frame",
        name: layerName(el),
        box: pack(rect),
        fill: fill || undefined,
        stroke,
        radius: radius || undefined,
        clip: clip || undefined,
        gradient,
        donut,
        children: frames.length ? frames : undefined,
        action,
        label: active ? el.textContent.trim().slice(0, 100) : undefined,
      },
    ];
  }
  for (const el of document.getElementById("root").children) layers.push(...visit(el));
  const dialog = document.querySelector("dialog[open]");
  if (dialog)
    layers.push(
      {
        type: "frame",
        name: "Dialog backdrop",
        box: [0, 0, innerWidth, innerHeight],
        fill: ["#1f0a12", 0.66],
      },
      ...visit(dialog, true),
    );
  return {
    background: color(getComputedStyle(document.body).backgroundColor)?.[0],
    contentHeight: scrollHeight,
    layers,
    fonts: [...fonts],
  };
}

const images = {};
for (const image of [
  "foodsense-hero.png",
  "food/tikka.jpg",
  "food/biryani.jpg",
  "food/burger.jpg",
  "food/pizza.jpg",
  "food/karahi.jpg",
  "food/interior.jpg",
]) {
  images["/" + image] = (
    await fs.readFile(new URL("../public/" + image, import.meta.url))
  ).toString("base64");
}
const screens = [];
const fonts = new Set();
const accounts = {
  Admin: { email: "admin@foodsense.demo", role: "Admin" },
  Customer: { email: "customer@foodsense.demo", role: "Customer" },
  Waiter: { email: "waiter@foodsense.demo", role: "Waiter" },
  Chef: { email: "chef@foodsense.demo", role: "Chef" },
};
const state = (name, value) =>
  run(
    (key, next) => sessionStorage.setItem("foodsense-v2-" + key, JSON.stringify(next)),
    name,
    value,
  );
async function switchRole(role) {
  await state("session", accounts[role] || null);
  await run(() => location.reload());
  await wait(240);
}
async function click(label, scope = "body", last = false) {
  const clicked = await run(
    (label, scope, last) => {
      const candidates = [
        ...(document.querySelector(scope)?.querySelectorAll("button, a") ?? []),
      ].filter((el) => el.textContent.trim() === label || el.getAttribute("aria-label") === label);
      const node = last ? candidates[candidates.length - 1] : candidates[0];
      if (!node || node.disabled) return false;
      node.click();
      return true;
    },
    label,
    scope,
    last,
  );
  if (!clicked) throw new Error("Could not open design state: " + label);
  await wait(180);
}
async function fill(name, value) {
  await run(
    (name, value) => {
      const element = [...document.querySelectorAll("input, select, textarea")].find(
        (el) => el.name === name,
      );
      if (!element) throw new Error("Could not find " + name);
      Object.getOwnPropertyDescriptor(element.constructor.prototype, "value").set.call(
        element,
        value,
      );
      element.dispatchEvent(
        new Event(element.tagName === "SELECT" ? "change" : "input", { bubbles: true }),
      );
    },
    name,
    value,
  );
}
async function take(page, name, route, width = 1440, action) {
  const height = width === 390 ? 844 : 960;
  await viewport(width, height);
  await navigate(route);
  if (action) await action();
  const result = await run(readScreen);
  if (!result.layers.length) throw new Error("Empty frame " + name);
  for (const font of result.fonts) fonts.add(font);
  delete result.fonts;
  screens.push({ page, name, route, width, height, ...result });
  console.log(name + " · " + width);
}

await viewport(1440, 960);
await navigate("/");
await run(() => {
  localStorage.clear();
  sessionStorage.clear();
  location.reload();
});
await wait(400);
for (const [name, route] of [
  ["Landing", "/"],
  ["Public menu", "/menu"],
  ["About FoodSense", "/about"],
  ["Contact", "/contact"],
  ["Locations", "/locations"],
  ["Privacy policy", "/privacy"],
  ["Terms and conditions", "/terms"],
])
  await take(4, name, route);
for (const [name, route] of [
  ["Log in", "/login"],
  ["Admin sign-in", "/admin-login"],
  ["Register", "/register"],
  ["Forgot password", "/forgot"],
  ["Reset password", "/reset"],
  ["Session expired", "/session-expired"],
  ["Access denied", "/access-denied"],
])
  await take(5, name, route);
await take(5, "Select your role", "/login", 1440, async () => {
  await click("Admin", ".demo-box");
  await click("Log in", ".auth-form");
});
await take(6, "Dish details", "/dish/tikka");
const sampleCart = [
  {
    key: "tikka",
    dishId: "tikka",
    name: "Chicken Tikka Platter",
    image: "/food/tikka.jpg",
    size: "Single serving",
    quantity: 2,
    price: 1249,
    note: "Less spicy",
  },
  {
    key: "biryani",
    dishId: "biryani",
    name: "Chicken Biryani",
    image: "/food/biryani.jpg",
    size: "Single serving",
    quantity: 1,
    price: 899,
    note: "",
  },
];
await state("cart", sampleCart);
await switchRole("Customer");
await take(6, "My cart", "/cart");
await take(6, "Checkout", "/checkout");
await click("Confirm Order");
const newOrder = await run(() => location.hash.slice(1));
await take(6, "Order placed", newOrder);
await state("cart", sampleCart);
await run(() => location.reload());
await wait(240);
await take(6, "Order tracking", "/order/FS-2045");
await take(6, "Review form", "/order/FS-2045", 1440, () => click("Leave a Review"));
await take(11, "Invoice", "/invoice/FS-2045");
for (const [name, route] of [
  ["Customer overview", "home"],
  ["My orders", "orders"],
  ["My reservations", "reservations"],
  ["Favorites", "favorites"],
  ["My reviews", "reviews"],
  ["Customer notifications", "notifications"],
  ["My profile", "profile"],
])
  await take(6, name, "/customer/" + route);
await take(10, "QR table confirmation", "/qr/T-08");
await take(10, "Invalid QR code", "/qr/T-99");
await take(10, "Reserve a table", "/reserve");
await take(10, "Reservation confirmed", "/reserve", 1440, async () => {
  await fill("phone", "03005550209");
  await fill("table", "T-01");
  await click("Confirm Reservation");
});
await switchRole("Waiter");
await take(9, "Assigned tables", "/waiter/tables");
await take(9, "Create customer order", "/waiter/create-order");
await take(9, "Ready to serve", "/waiter/ready");
await take(9, "Waiter order detail", "/waiter/ready", 1440, () => click("View", ".data-card"));
await take(9, "Served order", "/waiter/ready", 1440, async () => {
  await click("View", ".data-card");
  await click("Serve Order", "dialog");
});
await switchRole("Chef");
await take(9, "Kitchen display", "/chef/kitchen");
await take(9, "Accepted order", "/chef/kitchen", 1440, () =>
  click("Accept Order", ".kanban-col.k0"),
);
await take(9, "Preparing order", "/chef/kitchen", 1440, () =>
  click("Start Cooking", ".kanban-col.k0", true),
);
await take(9, "Kitchen order history", "/chef/history");
await switchRole("Admin");
for (const [page, items] of [
  [7, [["Dashboard", "dashboard"]]],
  [
    8,
    [
      ["Menu management", "menu"],
      ["Restaurants", "restaurants"],
      ["Branches", "branches"],
      ["Categories", "categories"],
      ["Sizes", "sizes"],
      ["Ingredients", "ingredients"],
    ],
  ],
  [
    9,
    [
      ["Order management", "orders"],
      ["Order types", "order-types"],
      ["Active cart", "active-cart"],
    ],
  ],
  [
    10,
    [
      ["Reservations calendar", "reservations"],
      ["Dining floor", "tables"],
      ["Dining tables", "table-records"],
      ["Dining areas", "areas"],
      ["QR table card", "qr"],
    ],
  ],
  [
    11,
    [
      ["Billing & invoices", "billing"],
      ["Payments", "payments"],
      ["Payment methods", "payment-methods"],
      ["Discounts", "discounts"],
      ["Coupons", "coupons"],
      ["Coupon usage", "coupon-usage"],
      ["Tax settings", "taxes"],
    ],
  ],
  [
    12,
    [
      ["Inventory", "stock"],
      ["Low stock alerts", "low-stock"],
      ["Suppliers", "suppliers"],
      ["Purchases", "purchases"],
      ["Stock movement history", "movements"],
      ["Measurement units", "units"],
    ],
  ],
  [
    13,
    [
      ["Staff management", "staff"],
      ["Departments", "departments"],
      ["Work shifts", "shifts"],
      ["Attendance", "attendance"],
      ["Customers", "customers"],
      ["Reviews", "reviews"],
    ],
  ],
  [14, [["Reports & analytics", "reports"]]],
  [
    15,
    [
      ["Users", "users"],
      ["Roles and permissions", "roles"],
      ["Active sessions", "sessions"],
      ["Notifications", "notifications"],
      ["Audit logs", "audit"],
      ["Settings", "settings"],
      ["API overview", "api"],
    ],
  ],
]) {
  for (const [name, route] of items) await take(page, name, "/admin/" + route);
}
await take(8, "Add menu item", "/admin/menu", 1440, () => click("Add Menu Item"));
await fill("name", "Chicken Handi");
await fill("description", "Tender chicken cooked in a creamy tomato and ginger sauce.");
await run(() => {
  const el = document.querySelector(".price-fields input[type=number]");
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, "1499");
  el.dispatchEvent(new Event("input", { bubbles: true }));
});
await click("Save Menu Item", "dialog");
await take(8, "Updated menu", "/admin/menu");
await take(11, "Invoice preview", "/admin/billing", 1440, () =>
  click("View Invoice", ".data-card"),
);
await take(11, "Record payment", "/admin/billing", 1440, () =>
  click("Record Payment", ".data-card"),
);
await take(12, "Receive purchase", "/admin/purchases", 1440, () => click("Add Purchase"));
await take(3, "Food cards and category controls", "/menu");
await take(3, "Kitchen cards and status indicators", "/admin/kitchen");
await take(3, "Invoice and print actions", "/invoice/FS-2045", 1440, async () => {
  await state("session", accounts.Customer);
  await run(() => location.reload());
  await wait(260);
});
for (const width of [1280, 768, 390])
  for (const [name, route] of [
    ["Landing", "/"],
    ["Digital menu", "/menu"],
    ["Cart", "/cart"],
    ["Checkout", "/checkout"],
    ["Table reservation", "/reserve"],
    ["Customer overview", "/customer/home"],
  ])
    await take(16, name + " / " + width, route, width);
await switchRole("Admin");
for (const width of [1280, 768, 390])
  for (const [name, route] of [
    ["Admin dashboard", "/admin/dashboard"],
    ["Kitchen", "/admin/kitchen"],
  ])
    await take(16, name + " / " + width, route, width);
await fs.writeFile(
  new URL("./foodsense-design.json", import.meta.url),
  JSON.stringify({ version: 1, screens, fonts: [...fonts], images }),
);
console.log("Exported " + screens.length + " editable frames.");
end();
