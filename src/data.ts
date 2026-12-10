import { useEffect, useState } from "react";
import { branches, tables } from "./restaurantConfig";
import type { PosSale } from "../functions/posModel";
export { branches, tables } from "./restaurantConfig";

export const money = (amount: number) => "Rs. " + amount.toLocaleString("en-PK", { maximumFractionDigits: 2 });
const pkDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Karachi",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export const restaurantDay = (value: string | Date) =>
  pkDate.format(typeof value === "string" ? new Date(value) : value);
export const today = () => restaurantDay(new Date());
export const progress = [
  "Pending",
  "Confirmed",
  "Preparing",
  "Ready",
  "Served",
  "Completed",
] as const;
export type Status = (typeof progress)[number] | "Cancelled";
export type Role = "Customer" | "Admin" | "Chef" | "Waiter" | "Manager" | "Cashier";
export type Account = {
  name: string;
  email: string;
  phone?: string;
  password: string;
  roles: Role[];
};
export const demoAccounts: Account[] = [
  {
    name: "Ayesha Malik",
    email: "customer@foodsense.demo",
    password: "FoodSense123",
    roles: ["Customer"],
  },
  {
    name: "Ahmed Hassan",
    email: "admin@foodsense.demo",
    password: "FoodSense123",
    roles: ["Admin", "Waiter", "Chef"],
  },
  { name: "Sana Malik", email: "cashier@foodsense.demo", password: "FoodSense123", roles: ["Cashier"] },
  { name: "Omar Hassan", email: "manager@foodsense.demo", password: "FoodSense123", roles: ["Manager"] },
  { name: "Ahmed Ali", email: "chef@foodsense.demo", password: "FoodSense123", roles: ["Chef"] },
  {
    name: "Raza Khan",
    email: "waiter@foodsense.demo",
    password: "FoodSense123",
    roles: ["Waiter"],
  },
];
export type Dish = {
  id: string;
  name: string;
  category: string;
  description: string;
  image: string;
  rating: number;
  popular: number;
  available: boolean;
  sizes: { name: string; price: number; recipe?: Record<string, number> }[];
  ingredients: string;
  recipe?: Record<string, number>;
};
export const categories = [
  "BBQ",
  "Rice",
  "Burgers",
  "Pizza",
  "Karahi",
  "Snacks",
  "Fried Items",
  "Desserts",
  "Beverages",
  "Chinese Food",
  "Chinese Drinks",
];

export function categoryLabel(category: string) {
  if (category === "Beverages") return "Drinks";
  if (category === "Desserts") return "Sweet Dishes";
  return category;
}

export function matchesMenuCategory(category: string, dishCategory: string) {
  return category === dishCategory || (category === "Beverages" && dishCategory === "Chinese Drinks");
}

type SeedDish = [
  id: string,
  name: string,
  category: string,
  description: string,
  price: number,
  rating: number,
  popular: number,
  serving?: string,
  largerServingPrice?: number,
  largerServingName?: string,
];
const dishes: SeedDish[] = [
  [
    "tikka",
    "Chicken Tikka Platter",
    "BBQ",
    "Flame-grilled chicken with house spices, mint chutney and fresh lime.",
    1249,
    4.9,
    124,
  ],
  [
    "biryani",
    "Chicken Biryani",
    "Rice",
    "Fragrant basmati rice layered with slow-cooked chicken and whole spices.",
    899,
    4.9,
    98,
  ],
  [
    "burger",
    "Classic Beef Burger",
    "Burgers",
    "Juicy grilled beef, melted cheddar and house sauce on a toasted bun.",
    699,
    4.8,
    86,
  ],
  [
    "pizza",
    "Pepperoni Pizza",
    "Pizza",
    "Oven-baked pizza with rich tomato sauce, mozzarella and beef pepperoni.",
    1299,
    4.7,
    72,
  ],
  [
    "karahi",
    "Mutton Karahi",
    "Karahi",
    "Tender mutton simmered in tomatoes, ginger, green chilies and spices.",
    2499,
    4.8,
    63,
  ],
];
const addedDishes: SeedDish[] = [
  ["samosas", "Punjabi Samosas", "Snacks", "Crisp pastry filled with spiced potatoes and peas, served with mint chutney.", 299, 4.7, 41, "2 pieces"],
  ["masala-fries", "Masala Fries", "Snacks", "Golden fries tossed with chaat masala and served with house dip.", 349, 4.6, 39],
  ["chicken-pakoras", "Chicken Pakoras", "Snacks", "Bite-sized chicken fritters in a spiced gram-flour batter.", 549, 4.8, 33],
  ["gulab-jamun", "Gulab Jamun", "Desserts", "Soft milk dumplings soaked in warm cardamom syrup.", 299, 4.8, 38, "2 pieces"],
  ["kheer", "Pistachio Kheer", "Desserts", "Slow-cooked rice pudding finished with cardamom and pistachios.", 349, 4.7, 28, "1 bowl"],
  ["gajar-halwa", "Gajar Ka Halwa", "Desserts", "Grated carrots cooked with milk and ghee, topped with chopped nuts.", 449, 4.8, 31, "1 bowl"],
  ["mango-lassi", "Mango Lassi", "Beverages", "A chilled blend of ripe mango and creamy yogurt.", 399, 4.8, 43, "1 glass"],
  ["mint-lemonade", "Mint Lemonade", "Beverages", "Fresh lemon and mint poured over ice with sparkling water.", 329, 4.7, 35, "1 glass"],
  ["doodh-patti", "Doodh Patti Chai", "Beverages", "Strong black tea simmered in milk and served hot.", 199, 4.8, 29, "1 cup"],
];

const karahiDishes: SeedDish[] = [
  [
    "lahori-chicken-karahi",
    "Lahori Chicken Karahi",
    "Karahi",
    "Bone-in chicken cooked with fresh tomatoes, green chilies and ginger.",
    1499,
    4.8,
    37,
    "Half",
    2499,
  ],
  [
    "white-chicken-karahi",
    "White Chicken Karahi",
    "Karahi",
    "Chicken simmered in a creamy yogurt masala with black pepper and green chilies.",
    1699,
    4.8,
    32,
    "Half",
    2799,
  ],
  [
    "peshawari-beef-karahi",
    "Peshawari Beef Karahi",
    "Karahi",
    "Tender beef tossed with reduced tomatoes, green chilies and fresh ginger.",
    1899,
    4.7,
    26,
    "Half",
    3199,
  ],
];

const mainCourseDishes: SeedDish[] = [
  [
    "chicken-malai-boti",
    "Chicken Malai Boti",
    "BBQ",
    "Tender boneless chicken marinated in cream and mild spices, then grilled over charcoal.",
    1199,
    4.8,
    55,
  ],
  [
    "beef-seekh-kebabs",
    "Beef Seekh Kebabs",
    "BBQ",
    "Charcoal-grilled minced beef skewers served with mint chutney and sliced onions.",
    1099,
    4.7,
    51,
  ],
  [
    "beef-pulao",
    "Beef Pulao",
    "Rice",
    "Fragrant basmati rice cooked in beef stock with tender beef and whole spices.",
    1049,
    4.8,
    45,
  ],
  [
    "chicken-fried-rice",
    "Chicken Fried Rice",
    "Rice",
    "Wok-tossed rice with diced chicken, egg, carrots, peas and spring onions.",
    799,
    4.6,
    37,
  ],
  [
    "chicken-fajita-pizza",
    "Chicken Fajita Pizza",
    "Pizza",
    "Topped with grilled fajita chicken, bell peppers, onions and melted mozzarella.",
    1399,
    4.8,
    52,
    "Medium",
    2049,
  ],
  [
    "garden-vegetable-pizza",
    "Garden Vegetable Pizza",
    "Pizza",
    "Tomato and mozzarella pizza topped with mushrooms, black olives and bell peppers.",
    1199,
    4.6,
    32,
    "Medium",
    1799,
  ],
  [
    "crispy-chicken-burger",
    "Crispy Chicken Burger",
    "Burgers",
    "Golden breaded chicken, crisp lettuce and house mayonnaise in a toasted bun.",
    749,
    4.8,
    54,
  ],
  [
    "double-smash-burger",
    "Double Smash Burger",
    "Burgers",
    "Two griddled beef patties with crispy edges, cheddar, pickles and burger sauce.",
    1099,
    4.9,
    58,
  ],
];

function seedDish(
  [
    id, name, category, description, price, rating, popular, serving,
    largerServingPrice, largerServingName,
  ]: SeedDish,
): Dish {
  const largerServing = largerServingName ?? (
    category === "Karahi" ? "Full" : category === "Pizza" ? "Large" : undefined
  );
  return {
    id,
    name,
    category,
    description,
    rating,
    popular,
    image: "/food/" + id + ".jpg",
    available: true,
    sizes: [
      {
        name: serving ?? (category === "Karahi" ? "Half" : category === "Pizza" ? "Medium" : "Single serving"),
        price,
      },
      ...(largerServing
        ? [{ name: largerServing, price: largerServingPrice ?? price + 650 }]
        : []),
    ],
    ingredients: "",
  };
}

const menuAdditions = addedDishes.map(seedDish);
const karahiAdditions = karahiDishes.map(seedDish);
const mainCourseAdditions = mainCourseDishes.map(seedDish);
const sweetRice = seedDish([
  "zarda",
  "Zarda (Sweet Rice)",
  "Rice",
  "Sweet golden basmati rice with cardamom, raisins, almonds and pistachios.",
  399,
  4.8,
  28,
  "1 bowl",
]);
const drinkAdditions = ([
  [
    "rose-sharbat",
    "Rose Sharbat",
    "Beverages",
    "Chilled rose syrup stirred into cold water and served over ice.",
    249,
    4.7,
    30,
    "1 glass",
  ],
  [
    "fresh-orange-juice",
    "Fresh Orange Juice",
    "Beverages",
    "Freshly squeezed orange juice served chilled.",
    449,
    4.8,
    32,
    "1 glass",
  ],
  [
    "peach-iced-tea",
    "Peach Iced Tea",
    "Beverages",
    "Brewed black tea with peach and a squeeze of lemon, poured over ice.",
    379,
    4.7,
    29,
    "1 glass",
  ],
  [
    "cold-coffee",
    "Cold Coffee",
    "Beverages",
    "Chilled coffee with creamy milk, served over ice.",
    499,
    4.8,
    34,
    "1 glass",
  ],
] satisfies SeedDish[]).map(seedDish);
const dessertAdditions = ([
  [
    "vanilla-ice-cream",
    "Vanilla Ice Cream",
    "Desserts",
    "Creamy vanilla bean ice cream served cold.",
    349,
    4.7,
    29,
    "2 scoops",
  ],
  [
    "chocolate-ice-cream",
    "Chocolate Ice Cream",
    "Desserts",
    "Rich cocoa ice cream finished with chocolate shavings.",
    399,
    4.8,
    35,
    "2 scoops",
  ],
  [
    "chocolate-fudge-cake",
    "Chocolate Fudge Cake",
    "Desserts",
    "Layers of moist chocolate sponge with glossy fudge frosting.",
    599,
    4.9,
    47,
    "1 slice",
  ],
  [
    "red-velvet-cake",
    "Red Velvet Cake",
    "Desserts",
    "Soft red velvet cake layered with cream cheese frosting.",
    649,
    4.8,
    31,
    "1 slice",
  ],
  [
    "chocolate-brownie",
    "Chocolate Brownie",
    "Desserts",
    "Warm, fudgy brownie with a crackly top and dark chocolate chunks.",
    449,
    4.8,
    37,
    "1 piece",
  ],
  [
    "chocolate-mousse",
    "Chocolate Mousse",
    "Desserts",
    "Chilled whipped chocolate mousse topped with chocolate curls.",
    499,
    4.7,
    26,
    "1 cup",
  ],
] satisfies SeedDish[]).map(seedDish);
const hotCoffee = seedDish([
  "hot-coffee",
  "Hot Coffee",
  "Beverages",
  "Freshly brewed coffee with warm milk, served hot.",
  349,
  4.7,
  27,
  "1 cup",
]);
const chineseAdditions = ([
  [
    "kung-pao-chicken",
    "Kung Pao Chicken",
    "Chinese Food",
    "Wok-seared chicken with roasted peanuts, dried chilies and spring onions.",
    1249, 4.8, 34, "Regular", 1999, "Sharing",
  ],
  [
    "chicken-chow-mein",
    "Chicken Chow Mein",
    "Chinese Food",
    "Stir-fried noodles with chicken, cabbage, carrots and spring onions.",
    999, 4.8, 37, "Regular", 1599, "Sharing",
  ],
  [
    "sweet-and-sour-chicken",
    "Sweet & Sour Chicken",
    "Chinese Food",
    "Crispy chicken tossed with pineapple and bell peppers in a tangy glaze.",
    1199, 4.7, 30, "Regular", 1899, "Sharing",
  ],
  [
    "vegetable-spring-rolls",
    "Vegetable Spring Rolls",
    "Chinese Food",
    "Crisp rolls filled with cabbage and carrots, served with dipping sauce.",
    449, 4.7, 26, "3 pieces", 799, "6 pieces",
  ],
  [
    "jasmine-tea",
    "Jasmine Tea",
    "Chinese Drinks",
    "Hot green tea with a delicate jasmine aroma.",
    249, 4.7, 25, "1 cup", 599, "1 pot",
  ],
  [
    "lychee-iced-tea",
    "Lychee Iced Tea",
    "Chinese Drinks",
    "Chilled tea with juicy lychees, served over ice.",
    429, 4.8, 29, "Regular glass", 549, "Large glass",
  ],
] satisfies SeedDish[]).map(seedDish);
const burgerPizzaAdditions = ([
  [
    "mushroom-swiss-burger",
    "Mushroom Swiss Burger",
    "Burgers",
    "A seared beef patty topped with sautéed mushrooms and melted Swiss cheese.",
    999, 4.8, 35, "Burger only", 1249, "With masala fries",
  ],
  [
    "spicy-grilled-chicken-burger",
    "Spicy Grilled Chicken Burger",
    "Burgers",
    "A grilled chicken fillet with crisp slaw and a punchy red chili sauce.",
    849, 4.7, 32, "Burger only", 1099, "With masala fries",
  ],
  [
    "smoky-bbq-beef-burger",
    "Smoky BBQ Beef Burger",
    "Burgers",
    "A grilled beef patty with cheddar, crispy onion rings and smoky BBQ sauce.",
    1049, 4.8, 36, "Burger only", 1299, "With masala fries",
  ],
  [
    "tandoori-chicken-pizza",
    "Tandoori Chicken Pizza",
    "Pizza",
    "Tandoori chicken, red onion and mozzarella finished with fresh coriander.",
    1499, 4.8, 37, "Medium", 2199,
  ],
  [
    "four-cheese-pizza",
    "Four Cheese Pizza",
    "Pizza",
    "Mozzarella, cheddar, parmesan and crumbled feta on a golden crust.",
    1399, 4.7, 30, "Medium", 2049,
  ],
  [
    "spicy-beef-pizza",
    "Spicy Beef Pizza",
    "Pizza",
    "Seasoned minced beef, sliced jalapeños and melted mozzarella.",
    1599, 4.8, 34, "Medium", 2299,
  ],
] satisfies SeedDish[]).map(seedDish);
const friedItemAdditions = ([
  [
    "crispy-fried-chicken",
    "Crispy Fried Chicken",
    "Fried Items",
    "Bone-in chicken with a seasoned, golden crust, served with house dip.",
    649, 4.8, 35, "2 pieces", 1199, "4 pieces",
  ],
  [
    "crispy-chicken-wings",
    "Crispy Chicken Wings",
    "Fried Items",
    "Crunchy fried wing flats and drumettes served with a red chili dip.",
    699, 4.8, 33, "6 wings", 1249, "12 wings",
  ],
  [
    "fish-and-chips",
    "Fish & Chips",
    "Fried Items",
    "Crisp battered fish with thick-cut chips, tartar sauce and fresh lemon.",
    1099, 4.7, 30, "Regular", 1799, "Sharing",
  ],
  [
    "mozzarella-sticks",
    "Mozzarella Sticks",
    "Fried Items",
    "Golden breaded mozzarella served with tangy marinara.",
    549, 4.7, 29, "4 pieces", 949, "8 pieces",
  ],
] satisfies SeedDish[]).map(seedDish);
const moreFriedItems = ([
  [
    "chicken-nuggets",
    "Chicken Nuggets",
    "Fried Items",
    "Bite-sized chicken in a golden crumb coating, served with ketchup.",
    499, 4.7, 31, "6 pieces", 849, "12 pieces",
  ],
  [
    "fried-prawns",
    "Fried Prawns",
    "Fried Items",
    "Crisp breaded prawns with fresh lime and a creamy herb dip.",
    1099, 4.8, 28, "5 prawns", 1899, "10 prawns",
  ],
  [
    "onion-rings",
    "Onion Rings",
    "Fried Items",
    "Crunchy battered onion rings served with smoky house dip.",
    399, 4.6, 25, "6 rings", 699, "12 rings",
  ],
  [
    "fried-calamari",
    "Fried Calamari",
    "Fried Items",
    "Lightly breaded squid with fresh parsley and a squeeze of lemon.",
    1049, 4.7, 24, "Regular", 1749, "Sharing",
  ],
  [
    "crispy-cauliflower-bites",
    "Crispy Cauliflower Bites",
    "Fried Items",
    "Golden battered cauliflower florets served with sweet chili dip.",
    499, 4.7, 26, "Regular", 849, "Sharing",
  ],
  [
    "loaded-chicken-fries",
    "Loaded Chicken Fries",
    "Fried Items",
    "Fries topped with crispy chicken, creamy cheese sauce and spring onions.",
    699, 4.8, 34, "Regular", 1099, "Sharing",
  ],
] satisfies SeedDish[]).map(seedDish);
const allMenuAdditions = [
  ...menuAdditions,
  ...karahiAdditions,
  ...mainCourseAdditions,
  sweetRice,
  ...drinkAdditions,
  ...dessertAdditions,
  hotCoffee,
  ...chineseAdditions,
  ...burgerPizzaAdditions,
  ...friedItemAdditions,
  ...moreFriedItems,
];
export const initialMenu = [...dishes.map(seedDish), ...allMenuAdditions];

export function missingMenuAdditions(menu: Dish[], additions: readonly Dish[] = allMenuAdditions) {
  const ids = new Set(menu.map((dish) => dish.id));
  const names = new Set(menu.map((dish) => dish.name.trim().toLowerCase()));
  return additions.filter((dish) => !ids.has(dish.id) && !names.has(dish.name.toLowerCase()));
}
export type Line = {
  key: string;
  dishId: string;
  name: string;
  image: string;
  size: string;
  quantity: number;
  price: number;
  note: string;
  posBatch?: number;
  posCategory?: string;
};
export type OrderType = "Dine-in" | "Takeaway" | "Delivery";
export type Order = {
  id: string;
  customer: string;
  email: string;
  table: string;
  type: OrderType;
  created: string;
  lines: Line[];
  status: Status;
  history: { status: Status; at: string }[];
  payment: string;
  paid: boolean;
  billed: boolean;
  note: string;
  address: string;
  tax: number;
  discount: number;
  coupon: string;
  branch: string;
  pos?: PosSale;
};
export const totals = (lines: Line[], discount = 0, tax = 0.1) => {
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const saving = Math.round(subtotal * discount);
  const taxAmount = Math.round((subtotal - saving) * tax);
  return { subtotal, saving, taxAmount, total: subtotal - saving + taxAmount };
};

export function configuredTables(records?: Record<string, string>[]) {
  if (!records) return tables.map((table) => ({ ...table, status: "Available" }));
  return records.map((row) => ({
    id: row["Table number"],
    seats: Number(row.Seats),
    area: row["Dining area"],
    status: row.Status,
  }));
}
export const statuses = [...progress, "Cancelled"] as const;
export const paymentMethods = ["Cash at counter", "Demo card", "Demo mobile wallet"];
const seed = new Date();
export const initialOrders: Order[] = (
  [
    ["FS-2048", "Hassan Ali", "T-08", "Dine-in", "Preparing", 0, 2],
    ["FS-2047", "Sara Khan", "T-07", "Dine-in", "Ready", 4, 1],
    ["FS-2046", "Usman Raza", "", "Takeaway", "Pending", 3, 2],
    ["FS-2045", "Ayesha Malik", "T-04", "Dine-in", "Completed", 1, 2],
    ["FS-2044", "Bilal Ahmed", "", "Delivery", "Confirmed", 2, 3],
    ["FS-2043", "Hira Aslam", "T-02", "Dine-in", "Pending", 2, 2],
  ] as const
).map(([id, customer, table, type, status, item, quantity], index) => {
  const dish = initialMenu[item];
  const created = new Date(seed.getTime() - (index * 6 + 4) * 60000).toISOString();
  return {
    id,
    customer,
    email: customer === "Ayesha Malik" ? demoAccounts[0].email : "",
    table,
    type,
    created,
    lines: [
      {
        key: dish.id,
        dishId: dish.id,
        name: dish.name,
        image: dish.image,
        size: dish.sizes[0].name,
        quantity,
        price: dish.sizes[0].price,
        note: index === 0 ? "No onions" : "",
      },
    ],
    status,
    history: [
      { status: "Pending", at: created },
      ...(status === "Pending" ? [] : [{ status, at: created }]),
    ],
    payment: paymentMethods[0],
    paid: status === "Completed",
    billed: status === "Completed",
    note: "",
    address: "",
    tax: 0.1,
    discount: 0,
    coupon: "",
    branch: branches[0],
  };
});
export const reservationOccasions = [
  "Birthday",
  "Anniversary",
  "Family gathering",
  "Business meal",
  "Other",
] as const;
export const reservationNeeds = ["High chair", "Wheelchair access", "Space for a stroller"] as const;
export const reservationStatuses = ["Pending", "Confirmed", "Seated", "Completed", "Cancelled"] as const;

export type Reservation = {
  id: string;
  name: string;
  email: string;
  phone: string;
  date: string;
  time: string;
  guests: number;
  table: string;
  note: string;
  occasion?: (typeof reservationOccasions)[number];
  needs?: (typeof reservationNeeds)[number][];
  status: string;
};
export const initialReservations: Reservation[] = [
  {
    id: "R-101",
    name: "Hira Aslam",
    email: "",
    phone: "03005550114",
    date: today(),
    time: "19:00",
    guests: 6,
    table: "T-03",
    note: "Window seat if available",
    status: "Confirmed",
  },
];
export type Review = {
  id: string;
  order: string;
  name: string;
  email: string;
  rating: number;
  text: string;
};
export const initialReviews: Review[] = [
  {
    id: "V-1",
    order: "",
    name: "Mariam Khan",
    email: "",
    rating: 5,
    text: "The chicken tikka arrived still sizzling. Ordering from the table was quick and easy.",
  },
  {
    id: "V-2",
    order: "",
    name: "Hamza Raza",
    email: "",
    rating: 5,
    text: "We booked a table for six and everything was ready when we arrived. The biryani is a must.",
  },
  {
    id: "V-3",
    order: "",
    name: "Zara Ahmed",
    email: "",
    rating: 5,
    text: "Loved the food and the service. The QR menu made it easy for everyone to pick a dish.",
  },
];

function readStored<T>(storage: Storage, fullKey: string): T | undefined {
  try {
    const saved = storage.getItem(fullKey);
    return saved ? (JSON.parse(saved) as T) : undefined;
  } catch {
    return undefined;
  }
}

export function useStored<T>(key: string, fallback: T | (() => T), persistent = true) {
  const storage = persistent ? localStorage : sessionStorage;
  const fullKey = "foodsense-v2-" + key;
  const [value, setValue] = useState<T>(() => {
    const stored = readStored<T>(storage, fullKey);
    if (stored !== undefined) return stored;
    return typeof fallback === "function" ? (fallback as () => T)() : fallback;
  });
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.storageArea !== storage || event.key !== fullKey || !event.newValue) return;
      const saved = readStored<T>(storage, fullKey);
      if (saved !== undefined) setValue(saved);
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [storage, fullKey]);
  function update(next: T) {
    try {
      storage.setItem(fullKey, JSON.stringify(next));
    } catch {
      /* Keep the current browser state available. */
    }
    setValue(next);
  }
  return [value, update] as const;
}

export function useDemoMenu() {
  return useStored<Dish[]>("menu-v13", () => {
    const upgrades = [
      ["menu", menuAdditions],
      ["menu-v3", karahiAdditions],
      ["menu-v4", mainCourseAdditions],
      ["menu-v5", [sweetRice]],
      ["menu-v6", drinkAdditions],
      ["menu-v7", dessertAdditions],
      ["menu-v8", [hotCoffee]],
      ["menu-v9", chineseAdditions],
      ["menu-v10", burgerPizzaAdditions],
      ["menu-v11", friedItemAdditions],
      ["menu-v12", moreFriedItems],
    ] as const;
    let menu = initialMenu;
    for (const [key, additions] of upgrades) {
      const saved = readStored<Dish[]>(localStorage, "foodsense-v2-" + key);
      if (Array.isArray(saved)) menu = saved;
      menu = [...menu, ...missingMenuAdditions(menu, additions)];
    }
    return menu;
  });
}
export const localTime = (value: string) =>
  new Date(value).toLocaleString("en-PK", {
    timeZone: "Asia/Karachi",
    dateStyle: "medium",
    timeStyle: "short",
  });
