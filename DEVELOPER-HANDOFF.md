# FoodSense developer handoff

FoodSense is an interactive restaurant prototype in the React, Vite and Tailwind scaffold supplied by Figma Make. The Flask, Jinja2, Bootstrap, FastAPI and SQLite stack is the implementation target. The preview runs independently with seeded browser data and demo payment methods.

## Open the deliverables

- **Web prototype.** Open the Figma Make preview. For an independent local preview, run `npm install` and `npm run dev`. Use `npm run build` for a static build.
- **Editable design.** In a blank Figma Design file in the desktop app, use **Plugins → Development → Import plugin from manifest** and select [figma-design/manifest.json](figma-design/manifest.json). Run **FoodSense Design Importer**, select [foodsense-design.json](figma-design/foodsense-design.json), and choose **Build Editable Pages**. Figma creates the 18 design pages, native text and layers, token variables, component variants, and linked walkthrough frames. Browsable reference screens preserve their captured breakpoint layout. The token and component boards use Auto Layout. [Figma’s plugin quickstart](https://developers.figma.com/docs/plugins/plugin-quickstart-guide/)
- **Demo login.** On the login screen, choose Customer, Admin, Chef or Waiter in the **Demo accounts** section, then select **Log in**. The administrator account has an assigned role chooser. The public navigation also links straight to **Admin Portal** at `/#/admin-login`. Choose **Use Admin Demo**, then **Sign In to Admin** for direct entry to the dashboard. Registration creates Customer accounts. To start over, clear the site’s browser storage.

## Design specifications

| Element | Specification |
| --- | --- |
| Palette | Burgundy `#8B0000`, dark burgundy `#3D1018`, red `#C1121F`, coral `#FF5B35`, orange `#FDBA74` |
| Neutrals | Background `#F3F4F6`, surface `#FFFFFF`, text `#111827`, secondary `#6B7280`, border `#E5E7EB` |
| Status | Green `#16A34A`, amber `#F59E0B`, red `#DC2626`, blue `#2563EB`. Pair each color with status text. |
| Type | Poppins for headings, Inter for labels, forms, and body. Use 32–40 px for page display, 24–28 px for page headings, 18–20 px for section headings, and 12–16 px for copy and labels. The landing hero uses a larger display size. |
| Spacing | Build from 8 px with 4 px increments where needed. Use 12 px card radii, 8–9 px controls, and 44 px touch controls. |
| Layout | Desktop 1440, laptop 1280, tablet 768, and phone 390. Dashboard sidebar collapses on wider screens and opens as a drawer on tablet and phone. Tables scroll within their panels. |
| Form states | Provide native required and type checks, field-specific errors, disabled controls during invalid operations, submit feedback, and destructive-action confirmations. |

Name design frames by feature, screen, and breakpoint. For stateful frames, append the state name. Components use `Category / Name` and properties such as `State=Focus`. The UI’s buttons, badges, inputs, navigation, cards, charts and dialogs share tokens in [src/index.css](src/index.css). Use [src/ui.tsx](src/ui.tsx) as the reference for reusable components.

## Screen and workflow map

| Workflow | Click path | Implementation boundary |
| --- | --- | --- |
| Guest order | Landing → Menu → Dish → Cart → Checkout → Tracking | Menu is public. Tracking requires order ownership or the guest order receipt in this browser session. |
| QR dining | Scan a printed table card → Confirm table → Menu → Cart → Checkout | The QR code uses the address where the card is generated. Use a hosted or network address for phones and a signed or opaque table token in a production backend. |
| Administration | Admin → Menu management → Add menu item → Save | Sizes, prices, images and ingredients live with the dish form. Historical order lines preserve the name and price used at checkout. |
| Preparation | Chef → Kitchen display → Accept Order → Start Cooking → Mark as Ready | Pending and confirmed orders appear in the first column. Ready orders become available in the waiter workspace. |
| Table service | Waiter → Assigned tables → Create Order → Ready to Serve → Serve Order → Request Bill | The waiter view is limited to dine-in orders. A bill request makes an invoice available. |
| Reservations | Reserve a Table → Choose date, time, guests and area → Confirm | Availability checks table capacity and competing bookings. The admin calendar shows dates and bookings. |
| Inventory | Purchases → Add Purchase → Receive & Update Stock → Stock Movement History | Receipt updates stock and writes movement history together. |
| Billing | Served or completed order → Generate Invoice → Record Payment → Print Invoice | Print styles isolate the invoice, table card, or report. Tax and discounts are stored with each order. |
| Reporting | Reports → Select report, date range and branch → Export CSV or Print Report | Reports aggregate the same browser records used by the restaurant workflows. The dashboard weekly trend includes seed values labeled as sample data. |

## Suggested Jinja2 and FastAPI layout

The public shell corresponds to `base_public.html`; the role workspace shell corresponds to `base_workspace.html`. Use role-specific blueprints for admin, kitchen, and table service. Put navigation, buttons, table rows, forms, alerts, and modal shells in reusable Jinja2 macros. Chart data can be rendered as JSON for Chart.js.

| Method and path | Responsibilities |
| --- | --- |
| `GET /api/menu`, `GET /api/menu/{id}` | Categories, dish details, serving sizes, per-size prices, photos, availability |
| `POST /api/orders` | Validate ownership, table or address, availability and quantity. Calculate and snapshot prices, discounts and taxes. Insert order lines and initial history atomically. |
| `GET /api/orders/{id}`, `PUT /api/orders/{id}` | Authorize by role and order ownership. Apply valid status transitions and record timestamped history. |
| `DELETE /api/cart/{id}` | Clear a cart after confirming ownership. |
| `POST /api/reservations` | Check capacity and overlapping bookings before committing the reservation. |
| `GET /api/inventory` | Return stock by ingredient and branch, measurement unit, minimum, and last updated. |
| `GET /api/sales`, `GET /api/recommendations` | Aggregate paid orders and popular dishes with branch and date filters. |
| `GET /docs` | FastAPI Swagger UI. Set `VITE_API_URL` to the API origin so the in-app Swagger link opens the correct service. |

## Relational entity ownership

| Area | Tables and where users encounter them |
| --- | --- |
| Identity | `users`, `roles`, `permissions`, `user_roles`, `role_permissions`, `user_profiles`, `user_sessions` in authentication, profile editing, role assignment, permission reference and session management |
| Restaurant and menu | `restaurants`, `branches`, `categories`, `menu_items`, `sizes`, `item_prices`, `ingredients`, `menu_item_ingredients`, `menu_images` in restaurant setup, menu management and the nested item form |
| Ordering | `orders`, `order_items`, `order_statuses`, `order_status_history`, `carts`, `cart_items`, `order_types`, `order_notes` in checkout, staff ordering, order detail and status history |
| Reservations | `dining_tables`, `dining_areas`, `reservations`, `reservation_statuses`, `qr_codes` in booking, calendar, floor plan and table card management |
| Finance | `payments`, `payment_methods`, `invoices`, `discounts`, `coupons`, `coupon_usage`, `taxes` in billing, checkout, printed invoices and finance settings |
| Inventory | `inventory`, `suppliers`, `purchases`, `purchase_items`, `stock_movements`, `units` in stock lists, suppliers, purchase receipts and read-only movement history |
| Staff | `employees`, `departments`, `shifts`, `attendance` in employee records, scheduling, attendance and reports |
| Customer and audit | `reviews`, `favorites`, `notifications`, `audit_logs` in the customer workspace and administrative record views |

## Demo and production boundary

The prototype keeps shared restaurant state in local storage, with the active cart and guest receipts in session storage. Staff and guest workspaces can be demonstrated sequentially in the same browser. Production requires server-side password hashing and sessions, protected role assignment, authorization on every read and mutation, session revocation across devices, canonical price calculation, database uniqueness and foreign-key constraints, and transaction-safe inventory and billing writes. Email reset delivery and live QR credentials belong to the server integration. The FastAPI screen documents the proposed contracts and the data shown in the Figma walkthroughs is representative.

The bundled design can be refreshed with `node figma-design/export.mjs`, using an isolated Chrome profile with its debugging connection available at `FOODSENSE_CDP_URL` (default `http://127.0.0.1:9223`) and the built app served at `FOODSENSE_PREVIEW_URL` (default `http://127.0.0.1:8766`). The export resets FoodSense data in that isolated preview profile.

## Photography

The landing hero comes from the supplied project. The dish and dining-room photos were generated with built-in ImageGen and exported to `public/food/`. The generated contact sheet used this prompt.

> Generate one edge-to-edge 3 by 2 contact sheet for a Pakistani restaurant menu. Equal rectangular tiles, no gutters or borders or text, hard clean tile boundaries at exactly 1/3 and 2/3 width and 1/2 height, 3:2 landscape overall. Row 1: chicken tikka platter with charred chicken and lime on black plate; Karachi chicken biryani in copper bowl; tall grilled beef cheeseburger with lettuce on a stone plate. Row 2: pepperoni pizza; Pakistani mutton karahi in dark wok with ginger slivers; warm upscale Lahore restaurant interior with dark woods and warm pendant lamps. Premium real editorial photography, warm amber sidelighting, plum-brown backdrop, appetizing detail, distinct image per tile. Dish is fully centered in each respective tile. No text, no watermarks.

## Firebase-connected deployment

The local app, Firebase CLI, and hosted app use Firebase project `foodsenserestaurant-5eeeb`. Its Hosting URL is `https://foodsenserestaurant-5eeeb.web.app`. Firebase Authentication supports email/password, email verification, password reset and anonymous checkout. Cloud Firestore persists the menu, customer profiles and favorites, orders, reservations, reviews, and administrative records. Firestore rules scope customer records to their Firebase identity, and verified staff grants are stored in `staffAccess`. The initial Admin grant is assigned to the Firebase project owner. The grant takes effect when the owner signs in to FoodSense with a verified email. Register using that email. Registration sends the verification link automatically, and users can resend it from the profile or Admin sign-in screen. Sign in again after opening the link. Use the Users page to assign staff roles to registered accounts. Staff should verify their email before using an assigned role.

To build against the connected project locally, use the Firebase web app config from Project settings in `.env.local`. Map the values to `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, and `VITE_FIREBASE_APP_ID`. The supplied web configuration also sets `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, and `VITE_FIREBASE_MEASUREMENT_ID`. Analytics starts on supported browsers on hosted production builds. A build without those values uses the original browser-only demo. Browser-local demo records are separate from cloud records. The public checkout retains its existing demo payment options. POS staff record real-world payments manually after receiving cash or verifying an external transfer. FoodSense does not submit charges to payment gateways. The Flask/FastAPI sections above remain reference contracts for a future separate backend.

## FoodSense POS

**Admin → POS System** opens the terminal. Assign Cashier or Manager through **Admin → Users** using existing verified staff accounts. The Cashier workspace has the terminal, order receipts, and the cashier’s own registers. Managers handle refunds, branch register sessions, and POS reports. Waiters have a dine-in terminal and bill requests. POS orders appear in the existing Kitchen Display.

- **Pricing.** POS uses the first active Tax settings row and the effective dates on existing Discounts. **POS settings** sets the dine-in service percentage and the stock deduction point. Prices and charges on already-sent lines remain fixed. Discounts apply before tax and service, and delivery is added as a separate charge.
- **Stock.** In Menu management, select an existing ingredient and enter its base quantity per serving. A variation can override that quantity. Use the same unit in the ingredient and branch stock rows. Each tracked ingredient needs one Inventory row per branch. Ingredients without quantities are skipped. Cancelling a pending ticket restores its stock. Refunds after preparation begins leave stock consumed.
- **Cash and receipts.** Open a register at the order’s branch before recording cash. Record the amount applied to the order and the cash actually received. The difference is change. Use the transaction reference from confirmed external payments. Receipt preview supports 58 mm and 80 mm layouts. Select matching paper on the printer driver for browser printing.
- **Reports.** Financial amounts use payment and refund dates in Asia/Karachi. Order counts use order creation dates. Item and category breakdowns use settled orders. CSV includes the filtered ledger and summary breakdowns.

Install the frontend and Functions dependencies with npm before running verification. Run `npm run build`, `npx tsc --noEmit`, and `npm --prefix functions test`. The Functions build runs as a Firebase predeploy hook. For a connected deployment, use the existing Firebase web configuration, enable Cloud Functions on the project, and deploy together with `firebase deploy --only functions,firestore:rules,hosting` after building the frontend. Cloud Functions uses Node.js 22. Changes to cashier payments and inventory are validated by the callable Functions and committed in Firestore transactions.

Without Firebase web configuration, sign in through Demo accounts to try Admin, Cashier, Manager, Chef, and Waiter in the same browser. The demo records local activity and uses no live payment or restaurant data.
