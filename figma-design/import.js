figma.showUI(__html__, { width: 390, height: 260, themeColors: true });

const pageNames = [
  "01 Cover and Project Overview",
  "02 Design System",
  "03 Reusable Components",
  "04 Public Website",
  "05 Authentication",
  "06 Customer Portal",
  "07 Admin Dashboard",
  "08 Menu Management",
  "09 Orders and Kitchen Management",
  "10 Reservations and QR Management",
  "11 Billing and Payments",
  "12 Inventory and Suppliers",
  "13 Staff Management",
  "14 Reports and Analytics",
  "15 Settings and System Management",
  "16 Responsive Mobile Screens",
  "17 Interactive User Flows",
  "18 Developer Handoff",
];
const palette = {
  Burgundy: "#8b0000",
  "Dark burgundy": "#3d1018",
  Red: "#c1121f",
  Coral: "#ff5b35",
  Orange: "#fdba74",
  Background: "#f3f4f6",
  Surface: "#ffffff",
  Text: "#111827",
  "Secondary text": "#6b7280",
  Border: "#e5e7eb",
  Success: "#16a34a",
  Warning: "#f59e0b",
  Error: "#dc2626",
  Information: "#2563eb",
};
const rgb = (hex) => ({
  r: parseInt(hex.slice(1, 3), 16) / 255,
  g: parseInt(hex.slice(3, 5), 16) / 255,
  b: parseInt(hex.slice(5, 7), 16) / 255,
});
const solid = (hex) => ({ type: "SOLID", color: rgb(hex) });
const fontFor = new Map();
const imageFor = new Map();
let variables;
const typeStyles = [
  ["Display", "Poppins", 700, 72, 78],
  ["Heading 1", "Poppins", 700, 40, 48],
  ["Heading 2", "Poppins", 600, 28, 35],
  ["Heading 3", "Poppins", 600, 20, 25],
  ["Body", "Inter", 400, 14, 22],
  ["Label", "Inter", 600, 12, 17],
];

function report(text, error = false) {
  figma.ui.postMessage({ text, error });
}
async function loadFont(family, weight) {
  const key = family + " " + weight;
  if (fontFor.has(key)) return fontFor.get(key);
  const style =
    weight >= 750
      ? "ExtraBold"
      : weight >= 650
        ? "Bold"
        : weight >= 550
          ? "SemiBold"
          : weight >= 450
            ? "Medium"
            : "Regular";
  const candidates = [
    { family, style },
    { family: "Inter", style },
    { family: "Inter", style: "Regular" },
  ];
  for (const font of candidates) {
    try {
      await figma.loadFontAsync(font);
      fontFor.set(key, font);
      return font;
    } catch {}
  }
  throw new Error("The importer needs the Inter font.");
}
function fillFrom(color, opacity = 1) {
  if (!color) return [];
  const paint = { ...solid(color), opacity };
  const token = variables && variables.get(color);
  return [
    token && opacity === 1
      ? figma.variables.setBoundVariableForPaint(paint, "color", token)
      : paint,
  ];
}
function frame(parent, name, width, height, background) {
  const node = figma.createFrame();
  parent.appendChild(node);
  node.name = name;
  node.resize(width, height);
  node.fills = background ? fillFrom(background) : [];
  return node;
}
function auto(parent, name, width, padding = 20, gap = 12, background = "#ffffff") {
  const node = frame(parent, name, width, 100, background);
  node.layoutMode = "VERTICAL";
  node.primaryAxisSizingMode = "AUTO";
  node.counterAxisSizingMode = "FIXED";
  node.paddingTop = node.paddingBottom = node.paddingLeft = node.paddingRight = padding;
  node.itemSpacing = gap;
  node.cornerRadius = 12;
  return node;
}
function label(
  parent,
  value,
  size = 14,
  weight = 400,
  color = "#111827",
  family = "Inter",
  width = 0,
) {
  const node = figma.createText();
  parent.appendChild(node);
  node.fontName = fontFor.get(family + " " + weight) || fontFor.get("Inter 400");
  node.characters = value;
  node.name = value.slice(0, 65);
  node.fontSize = size;
  node.fills = fillFrom(color);
  if (width) {
    node.resize(width, Math.max(size, 1));
    node.textAutoResize = "HEIGHT";
  } else node.textAutoResize = "WIDTH_AND_HEIGHT";
  return node;
}
async function createTokens(page) {
  variables = new Map();
  const collection = figma.variables.createVariableCollection("FoodSense");
  const mode = collection.defaultModeId;
  for (const [name, hex] of Object.entries(palette)) {
    const token = figma.variables.createVariable("Color/" + name, collection, "COLOR");
    token.setValueForMode(mode, rgb(hex));
    variables.set(hex, token);
  }
  for (const [name, value] of Object.entries({
    "Space/4": 4,
    "Space/8": 8,
    "Space/16": 16,
    "Space/24": 24,
    "Space/32": 32,
    "Space/48": 48,
    "Radius/Card": 12,
    "Touch/Minimum": 44,
  })) {
    figma.variables.createVariable(name, collection, "FLOAT").setValueForMode(mode, value);
  }
  const board = auto(page, "FoodSense / Design system", 1040, 32, 20, "#f3f4f6");
  label(board, "FoodSense design system", 40, 700, "#111827", "Poppins");
  const grid = auto(board, "Brand palette", 976, 16, 12);
  grid.layoutMode = "HORIZONTAL";
  grid.layoutWrap = "WRAP";
  grid.counterAxisSizingMode = "AUTO";
  grid.counterAxisSpacing = 12;
  for (const [name, hex] of Object.entries(palette)) {
    const swatch = auto(grid, name, 146, 9, 5);
    swatch.strokes = fillFrom("#e5e7eb");
    const color = frame(swatch, "Color", 128, 43, hex);
    color.cornerRadius = 6;
    label(swatch, name, 12, 600);
    label(swatch, hex.toUpperCase(), 11, 400, "#6b7280");
  }
  const typography = auto(board, "Typography", 976, 18, 12);
  for (const [name, family, weight, size, height] of typeStyles) {
    const style = figma.createTextStyle();
    style.name = "FoodSense/" + name;
    style.fontName = fontFor.get(family + " " + weight);
    style.fontSize = size;
    style.lineHeight = { unit: "PIXELS", value: height };
    await label(
      typography,
      name + " · " + family,
      size,
      weight,
      "#111827",
      family,
    ).setTextStyleIdAsync(style.id);
  }
  label(
    board,
    "Spacing · 4, 8, 16, 24, 32, 48 px    Card radius · 12 px    Mobile touch target · 44 px",
    14,
    600,
  );
}
async function createLibrary(page, screens) {
  const board = auto(page, "FoodSense / Reusable components", 1440, 30, 14, "#f3f4f6");
  label(board, "Reusable components", 36, 700, "#111827", "Poppins");
  const make = (name, caption, bg, text, outline) => {
    const node = figma.createComponent();
    page.appendChild(node);
    node.name = name;
    node.resize(190, 44);
    node.layoutMode = "HORIZONTAL";
    node.primaryAxisAlignItems = "CENTER";
    node.counterAxisAlignItems = "CENTER";
    node.fills = fillFrom(bg);
    node.strokes = fillFrom(outline);
    node.cornerRadius = 8;
    label(node, caption, 13, 600, text);
    return node;
  };
  const variants = [
    ["Default", "#c1121f", "#ffffff", "#c1121f"],
    ["Hover", "#8b0000", "#ffffff", "#8b0000"],
    ["Active", "#3d1018", "#ffffff", "#3d1018"],
    ["Focus", "#c1121f", "#ffffff", "#ff5b35"],
    ["Disabled", "#e5e7eb", "#6b7280", "#e5e7eb"],
    ["Loading", "#c1121f", "#ffffff", "#c1121f"],
    ["Success", "#e7f7ed", "#13753a", "#16a34a"],
    ["Error", "#ffecee", "#a71520", "#dc2626"],
  ].map(([state, bg, text, border]) =>
    make(
      "State=" + state,
      state === "Loading"
        ? "Saving…"
        : state === "Success"
          ? "Saved"
          : state === "Error"
            ? "Try again"
            : "Save changes",
      bg,
      text,
      border,
    ),
  );
  const set = figma.combineAsVariants(variants, page);
  set.name = "Button / Primary";
  board.appendChild(set);
  set.layoutMode = "HORIZONTAL";
  set.layoutWrap = "WRAP";
  set.resize(894, 135);
  set.itemSpacing = 12;
  set.counterAxisSpacing = 12;
  set.paddingLeft = set.paddingRight = set.paddingTop = set.paddingBottom = 12;
  const list = [
    ["Button / Outline", "Reserve a table", "#ffffff", "#8b0000", "#e5e7eb"],
    ["Button / Danger", "Delete item", "#dc2626", "#ffffff", "#dc2626"],
    ["Input / Default", "Enter your email", "#ffffff", "#6b7280", "#e5e7eb"],
    ["Input / Error", "Email is required", "#fff1f0", "#a71520", "#dc2626"],
    ["Badge / Success", "Ready", "#e7f7ed", "#13753a", "#e7f7ed"],
    ["Badge / Warning", "Pending", "#fff3d8", "#915006", "#fff3d8"],
    ["Badge / Information", "Preparing", "#eaf2ff", "#235ca4", "#eaf2ff"],
    ["Notice / Confirmation", "Reservation confirmed", "#e7f7ed", "#13753a", "#e7f7ed"],
  ];
  for (const [name, caption, bg, text, outline] of list)
    board.appendChild(make(name, caption, bg, text, outline));
  label(board, "Screen components", 22, 600, "#111827", "Poppins");
  const catalog = [
    ["Food card", "Public menu", "dish-card"],
    ["Category filters", "Public menu", "category-row"],
    ["Global search", "Dashboard", "search-box"],
    ["KPI card", "Dashboard", "kpi"],
    ["Revenue chart", "Dashboard", "chart-card"],
    ["Order donut", "Dashboard", "order-types"],
    ["Workspace sidebar", "Dashboard", "sidebar"],
    ["Top navigation", "Dashboard", "topbar"],
    ["Data table", "Order management", "data-card"],
    ["Pagination", "Order management", "pager"],
    ["Order tabs", "Order management", "tabs"],
    ["Modal dialog", "Add menu item", "modal"],
    ["Kitchen ticket", "Kitchen display", "kitchen-card"],
    ["Dining table card", "Dining floor", "floor-tile"],
    ["Reservation calendar", "Reservations calendar", "calendar-card"],
    ["Checkout fields", "Checkout", "field-grid"],
    ["Order timeline", "Order tracking", "timeline"],
    ["QR table card", "QR table card", "qr-poster"],
    ["Printable invoice", "Invoice", "invoice"],
    ["Password field", "Log in", "password-wrap"],
    ["Empty state", "Favorites", "empty"],
  ];
  function find(layers, name) {
    for (const layer of layers) {
      if (layer.name === name) return layer;
      const nested = find(layer.children || [], name);
      if (nested) return nested;
    }
  }
  for (const [name, title, layerName] of catalog) {
    const screen = screens.find((screen) => screen.width === 1440 && screen.name === title);
    const layer = screen && find(screen.layers, layerName);
    if (!layer) continue;
    const node = figma.createComponent();
    board.appendChild(node);
    node.name = name;
    node.fills = [];
    node.resize(layer.box[2], layer.box[3]);
    buildLayer(layer, node, layer.box, []);
  }
  label(
    board,
    "The reference boards below carry editable examples of forms, food cards, tables, charts, modals, invoices and QR table cards.",
    14,
    400,
    "#6b7280",
    "Inter",
    890,
  );
  return board;
}

function imagePaint(key) {
  return imageFor.has(key)
    ? [{ type: "IMAGE", imageHash: imageFor.get(key), scaleMode: "FILL" }]
    : [];
}
function locate(node, box, parentBox) {
  node.x = box[0] - parentBox[0];
  node.y = box[1] - parentBox[1];
  node.resize(Math.max(0.1, box[2]), Math.max(0.1, box[3]));
}
function buildLayer(layer, parent, origin, clicks) {
  let node;
  if (layer.type === "text") {
    node = label(parent, layer.text, layer.size, layer.weight, layer.color, layer.font);
    const line = layer.line || layer.size * 1.2;
    node.lineHeight = { unit: "PIXELS", value: line };
    if (layer.letter) node.letterSpacing = { unit: "PIXELS", value: layer.letter };
    node.x = layer.box[0] - origin[0];
    node.y = layer.box[1] - origin[1] + (layer.box[3] - line) / 2;
    if (layer.italic) node.name += " / Emphasis";
    return node;
  }
  if (layer.type === "svg") {
    try {
      node = figma.createNodeFromSvg(layer.svg);
      parent.appendChild(node);
      locate(node, layer.box, origin);
      node.name = layer.name;
      return node;
    } catch {
      return undefined;
    }
  }
  if (layer.type === "image") {
    node = figma.createRectangle();
    parent.appendChild(node);
    node.name = layer.name;
    node.fills = imagePaint(layer.image);
    node.cornerRadius = layer.radius || 0;
    locate(node, layer.box, origin);
    return node;
  }
  node = frame(parent, layer.name, Math.max(0.1, layer.box[2]), Math.max(0.1, layer.box[3]));
  locate(node, layer.box, origin);
  if (layer.fill) node.fills = fillFrom(layer.fill[0], layer.fill[1]);
  if (layer.stroke) {
    node.strokes = fillFrom(layer.stroke[0], layer.stroke[1]);
    node.strokeWeight = layer.stroke[2];
    node.strokeAlign = "INSIDE";
  }
  if (layer.radius) node.cornerRadius = layer.radius;
  if (layer.clip) node.clipsContent = true;
  if (layer.gradient) {
    node.fills = [
      {
        type: "GRADIENT_LINEAR",
        gradientTransform:
          layer.gradient === "mobile"
            ? [
                [0, -1, 1],
                [1, 0, 0],
              ]
            : [
                [1, 0, 0],
                [0, 1, 0],
              ],
        gradientStops: [
          { position: 0, color: { ...rgb("#280b13"), a: 1 } },
          {
            position: layer.gradient === "mobile" ? 0.43 : 0.2,
            color: { ...rgb("#280b13"), a: 0.91 },
          },
          {
            position: layer.gradient === "mobile" ? 0.85 : 0.72,
            color: { ...rgb("#280b13"), a: 0.08 },
          },
          { position: 1, color: { ...rgb("#280b13"), a: 0 } },
        ],
      },
    ];
  }
  if (layer.donut) {
    node.fills = [
      {
        type: "GRADIENT_ANGULAR",
        gradientTransform: [
          [1, 0, 0],
          [0, 1, 0],
        ],
        gradientStops: [
          { position: 0, color: { ...rgb("#8b0000"), a: 1 } },
          { position: 0.5, color: { ...rgb("#8b0000"), a: 1 } },
          { position: 0.5, color: { ...rgb("#ff5b35"), a: 1 } },
          { position: 0.79, color: { ...rgb("#ff5b35"), a: 1 } },
          { position: 0.79, color: { ...rgb("#fdba74"), a: 1 } },
          { position: 1, color: { ...rgb("#fdba74"), a: 1 } },
        ],
      },
    ];
    const center = frame(node, "Donut center", layer.box[2] * 0.67, layer.box[3] * 0.67, "#ffffff");
    center.x = layer.box[2] * 0.165;
    center.y = layer.box[3] * 0.165;
    center.cornerRadius = 999;
  }
  if (layer.action)
    clicks.push({ node, action: layer.action, label: layer.label, top: layer.box[1] });
  for (const child of layer.children || []) buildLayer(child, node, layer.box, clicks);
  return node;
}

function addScreen(page, screen, index, name = screen.name) {
  const shell = frame(page, name, screen.width, screen.height, screen.background || "#ffffff");
  shell.x = (index % 3) * 1510;
  shell.y = Math.floor(index / 3) * 1100;
  shell.clipsContent = true;
  shell.overflowDirection = "VERTICAL";
  shell.setPluginData("foodsense-route", screen.route);
  const canvas = frame(
    shell,
    "Screen content",
    screen.width,
    Math.max(screen.contentHeight, screen.height),
  );
  const clicks = [];
  for (const layer of screen.layers) buildLayer(layer, canvas, [0, 0], clicks);
  return { shell, clicks };
}
async function link(source, destination) {
  await source.setReactionsAsync([
    {
      trigger: { type: "ON_CLICK" },
      actions: [
        {
          type: "NODE",
          destinationId: destination.id,
          navigation: "NAVIGATE",
          transition: null,
          preserveScrollPosition: false,
        },
      ],
    },
  ]);
}
const flows = [
  [
    "Admin portal",
    [
      ["Landing", "Admin Portal"],
      ["Admin sign-in", "Sign In to Admin"],
      ["Dashboard", "View Orders"],
      ["Order management", "View"],
    ],
  ],
  [
    "Sign in and choose a role",
    [
      ["Log in", "Log in"],
      ["Select your role", "Admin"],
      ["Dashboard", "Close"],
    ],
  ],
  [
    "Public ordering",
    [
      ["Landing", "View Menu"],
      ["Public menu", "Chicken Tikka Platter"],
      ["Dish details", "Add to Cart"],
      ["My cart", "Proceed to Checkout"],
      ["Checkout", "Confirm Order"],
      ["Order placed", "View Tracking"],
      ["Order tracking", "View Invoice"],
      ["Invoice", "Leave a Review"],
      ["Review form", "Submit Review"],
    ],
  ],
  [
    "QR ordering",
    [
      ["QR table confirmation", "Confirm Table & View Menu"],
      ["Public menu", "Chicken Tikka Platter"],
      ["Dish details", "Add to Cart"],
      ["My cart", "Proceed to Checkout"],
      ["Checkout", "Confirm Order"],
      ["Order placed", "Close"],
    ],
  ],
  [
    "Menu administration",
    [
      ["Dashboard", "Menu management"],
      ["Menu management", "Add Menu Item"],
      ["Add menu item", "Save Menu Item"],
      ["Updated menu", "Close"],
    ],
  ],
  [
    "Kitchen and service",
    [
      ["Kitchen display", "Accept Order"],
      ["Accepted order", "Start Cooking"],
      ["Preparing order", "Mark as Ready"],
      ["Ready to serve", "View"],
      ["Waiter order detail", "Serve Order"],
      ["Served order", "Request Bill"],
      ["Billing & invoices", "Record Payment"],
      ["Record payment", "Confirm Payment"],
      ["Invoice preview", "Print Invoice"],
    ],
  ],
  [
    "Reservations",
    [
      ["Reserve a table", "Confirm Reservation"],
      ["Reservation confirmed", "Close"],
    ],
  ],
  [
    "Inventory receipt",
    [
      ["Inventory", "Purchases"],
      ["Purchases", "Add Purchase"],
      ["Receive purchase", "Receive & Update Stock"],
      ["Stock movement history", "Close"],
    ],
  ],
];
async function createFlows(page, screens) {
  for (let i = 0; i < flows.length; i++) {
    const [name, steps] = flows[i];
    label(page, name, 26, 700, "#111827", "Poppins").y = i * 1160;
    const made = steps.flatMap(([title, action], j) => {
      const screen = screens.find((s) => s.name === title && s.width === 1440);
      if (!screen) return [];
      const result = addScreen(page, screen, 0, title + " / " + name);
      result.shell.x = j * 1510;
      result.shell.y = i * 1160 + 54;
      return [{ ...result, action }];
    });
    for (let j = 0; j < made.length - 1; j++) {
      const current = made[j],
        next = made[j + 1];
      const target = current.clicks.find(
        (hit) =>
          hit.top < current.shell.height &&
          (hit.action === current.action ||
            hit.label === current.action ||
            hit.action.includes(current.action)),
      );
      if (target) await link(target.node, next.shell);
      else {
        const button = auto(
          current.shell,
          "Next: " + next.shell.name.split(" / ")[0],
          218,
          10,
          4,
          "#8b0000",
        );
        button.x = current.shell.width - 245;
        button.y = current.shell.height - 70;
        label(button, "Continue · " + next.shell.name.split(" / ")[0], 12, 600, "#ffffff");
        await link(button, next.shell);
      }
    }
  }
}
async function createIntro(page, handoff = false) {
  const board = auto(
    page,
    handoff ? "FoodSense / Developer handoff" : "FoodSense / Project overview",
    1000,
    40,
    18,
    handoff ? "#f3f4f6" : "#3d1018",
  );
  const text = handoff ? "#111827" : "#ffffff";
  label(
    board,
    handoff ? "Developer handoff" : "FoodSense",
    handoff ? 38 : 72,
    700,
    text,
    "Poppins",
  );
  label(
    board,
    handoff ? "Flask · FastAPI · SQLite · SQLAlchemy" : "Scan. Order. Dine.",
    25,
    600,
    text,
    "Poppins",
  );
  const notes = handoff
    ? [
        "Page names follow the restaurant operations domains. Screen names are paired with the prototype routes in each frame’s metadata.",
        "Desktop 1440 px · Laptop 1280 px · Tablet 768 px · Phone 390 px.",
        "Use a shared Jinja2 layout for the public site and another for role workspaces. Keep the restaurant role and order ownership on the server.",
        "Use semantic forms, visible labels, server validation, transactional writes, and readable status text alongside color.",
        "The shared token collection maintains palette, spacing, radius and touch targets. Component variants appear on the Reusable Components page.",
        "See DEVELOPER-HANDOFF.md for route mappings, REST contracts, relationships, and demo instructions.",
      ]
    : [
        "Smart Restaurant Management & QR Ordering System",
        "Four workspaces for guests, administrators, cooks and waiters.",
        "Browse, reserve and order on the public site. Follow the order from preparation and service to invoicing.",
        "Interactive flow frames are grouped on page 17. Responsive screen variants appear on page 16.",
      ];
  for (const note of notes) label(board, note, 16, 400, text, "Inter", 900);
  if (!handoff) {
    const photo = frame(board, "FoodSense signature dishes", 920, 340);
    photo.fills = imagePaint("/foodsense-hero.png");
    photo.cornerRadius = 12;
  }
  return board;
}

figma.ui.onmessage = async (message) => {
  if (message.type !== "import") return;
  const data = message.data;
  try {
    if (figma.root.children.some((page) => pageNames.includes(page.name)))
      throw new Error("Open a blank Figma Design file before importing this bundle.");
    const fonts = [
      ...new Set(
        data.fonts.concat(
          typeStyles.map(([, family, weight]) => family + " " + weight),
          ["Inter 400", "Inter 600", "Poppins 600", "Poppins 700"],
        ),
      ),
    ];
    await Promise.all(
      fonts.map((value) => {
        const [family, weight] = value.split(" ");
        return loadFont(family, Number(weight));
      }),
    );
    for (const [key, base64] of Object.entries(data.images))
      imageFor.set(key, figma.createImage(figma.base64Decode(base64)).hash);
    const existing =
      figma.root.children.length === 1 && figma.currentPage.children.length === 0
        ? figma.currentPage
        : null;
    const pages = pageNames.map((name, i) => {
      const page = i === 0 && existing ? existing : figma.createPage();
      page.name = name;
      return page;
    });
    await figma.setCurrentPageAsync(pages[0]);
    await createIntro(pages[0]);
    await figma.setCurrentPageAsync(pages[1]);
    await createTokens(pages[1]);
    await figma.setCurrentPageAsync(pages[2]);
    const componentBoard = await createLibrary(pages[2], data.screens);
    for (let i = 0; i < pages.length; i++) {
      report("Building " + pageNames[i] + "…");
      await figma.setCurrentPageAsync(pages[i]);
      const items = data.screens.filter((screen) => screen.page === i + 1);
      const made = items.map((screen, j) => addScreen(pages[i], screen, j));
      if (i === 2) for (const entry of made) entry.shell.y += componentBoard.height + 90;
      const byRoute = new Map();
      items.forEach((screen, j) => {
        if (!byRoute.has(screen.route)) byRoute.set(screen.route, made[j].shell);
      });
      for (const entry of made)
        for (const hit of entry.clicks) {
          const next = byRoute.get(hit.action);
          if (next && next !== entry.shell) await link(hit.node, next);
        }
    }
    await figma.setCurrentPageAsync(pages[16]);
    await createFlows(pages[16], data.screens);
    await figma.setCurrentPageAsync(pages[17]);
    await createIntro(pages[17], true);
    await figma.setCurrentPageAsync(pages[0]);
    const cover = pages[0].children[0];
    figma.viewport.scrollAndZoomIntoView([cover]);
    report("Imported " + data.screens.length + " screen states across " + pages.length + " pages.");
  } catch (error) {
    report(String(error.message || error), true);
  }
};
