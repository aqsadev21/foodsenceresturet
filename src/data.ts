import { useState } from "react";

export const money = (amount: number) => "Rs. " + Math.round(amount).toLocaleString("en-PK");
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
export type Role = "Customer" | "Admin" | "Chef" | "Waiter";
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
  sizes: { name: string; price: number }[];
  ingredients: string;
};
export const categories = [
  "BBQ",
  "Rice",
  "Burgers",
  "Pizza",
  "Karahi",
  "Snacks",
  "Desserts",
  "Beverages",
];
const dishes: [string, string, string, string, number, number, number][] = [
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
export const initialMenu: Dish[] = dishes.map(
  ([id, name, category, description, price, rating, popular]) => ({
    id,
    name,
    category,
    description,
    price,
    rating,
    popular,
    image: "/food/" + id + ".jpg",
    available: true,
    sizes: [
      {
        name: category === "Karahi" ? "Half" : category === "Pizza" ? "Medium" : "Single serving",
        price,
      },
      ...(category === "Karahi" || category === "Pizza"
        ? [{ name: category === "Karahi" ? "Full" : "Large", price: price + 650 }]
        : []),
    ],
    ingredients: "",
  }),
);
export type Line = {
  key: string;
  dishId: string;
  name: string;
  image: string;
  size: string;
  quantity: number;
  price: number;
  note: string;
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
};
export const totals = (lines: Line[], discount = 0, tax = 0.1) => {
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const saving = Math.round(subtotal * discount);
  const taxAmount = Math.round((subtotal - saving) * tax);
  return { subtotal, saving, taxAmount, total: subtotal - saving + taxAmount };
};
export const branches = ["Gulberg, Lahore", "DHA, Lahore"];
export const tables = [4, 2, 6, 4, 8, 4, 2, 6].map((seats, i) => ({
  id: `T-0${i + 1}`,
  seats,
  area: i >= 6 ? "Terrace" : "Main dining",
}));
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

export function useStored<T>(key: string, fallback: T, persistent = true) {
  const storage = persistent ? localStorage : sessionStorage;
  const fullKey = "foodsense-v2-" + key;
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = storage.getItem(fullKey);
      return saved ? (JSON.parse(saved) as T) : fallback;
    } catch {
      return fallback;
    }
  });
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
export const localTime = (value: string) =>
  new Date(value).toLocaleString("en-PK", {
    timeZone: "Asia/Karachi",
    dateStyle: "medium",
    timeStyle: "short",
  });
