# OrderPe frontend

OrderPe lets small Indian sellers take orders on WhatsApp and get paid by UPI. A bot on the seller's WhatsApp number takes the order and sends the buyer a UPI pay link. The seller's team runs everything else from this web app: orders, chats, products and shop settings.

This repo is the seller web app: a mobile-first PWA built with React 19, Vite, Tailwind v4, TanStack Router and TanStack Query, and the Nova design system.

## Who uses it

| Person | How they use OrderPe | Signs in? |
|---|---|---|
| **Owner** | Runs the shop. Everything staff can do, plus WhatsApp connection, shop settings and staff accounts. | Yes, email and password |
| **Staff (seller team)** | Handles daily work: verifies payments, ships orders, replies to buyers, edits products. | Yes, email and password (created by the owner) |
| **Buyer** | Orders by messaging the shop's WhatsApp number, then pays on the UPI pay page from the link the bot sends. | No |

Accounts are created by the platform admin (owner) and by the owner (staff). There is no sign-up page.

### What each role can open

| Screen | Owner | Staff |
|---|:-:|:-:|
| Dashboard, Orders, Order detail | ✓ | ✓ |
| Chats and chat thread (reply, take over, resume the bot) | ✓ | ✓ |
| Products (add, edit, photos, sold out, hide) | ✓ | ✓ |
| Account (change password, log out) | ✓ | ✓ |
| Erase a buyer's data (chat thread menu) | ✓ | — |
| WhatsApp connection | ✓ | — |
| Settings (shop, UPI, cash on delivery, bot, appearance) | ✓ | — |
| Staff (add, reset password, remove) | ✓ | — |

Staff never see the owner-only items in the sidebar or the More menu. Opening one of those addresses directly sends them back to the dashboard.

## UI flows

### Order lifecycle

```mermaid
flowchart LR
  A[Buyer messages the shop on WhatsApp] --> B{Payment method}
  B -- UPI --> C[Awaiting payment]
  B -- Cash on delivery --> D[Confirmed COD]
  C -- buyer replies PAID --> E[Payment to verify]
  C -- seller marks paid --> F[Paid]
  E -- seller checks the money arrived --> F
  E -- money not received --> C
  D --> G[Shipped]
  F --> G
  G --> H[Delivered]
  C -. seller cancels .-> X[Cancelled]
  E -.-> X
  D -.-> X
  F -.-> X
```

The order detail screen shows only the moves the backend allows next (`allowed_next`). The forward move is the primary button. Cancel asks for confirmation, and an order can't be cancelled once shipped. The buyer gets a WhatsApp message when an order becomes Paid, Shipped (with tracking, if entered), Delivered or Cancelled.

### Owner flow

1. **Sign in** with email and password.
2. **Connect WhatsApp** (first run): choose the official Cloud API or a linked phone, accept the ban-risk notice for a linked phone, scan the QR code, then see the connected number. If the connection drops, an orange strip appears at the top of every page with a Connect link back to this step.
3. **Set up the shop** in Settings: shop name, UPI ID and payee name, cash on delivery on or off, payment-reminder delay, the bot's daily reply cap, WhatsApp message templates and light or dark theme. Each section saves on its own.
4. **Add products**: code (buyers order by code, for example K1), name, price in rupees, sizes or options, photos. Copy a product's order link to share it on Instagram or in a status.
5. **Add staff** in Staff, and reset a staff member's password if they forget it.
6. **Run the day** from the Dashboard, the same way staff do (below).

### Staff flow

1. **Sign in** with the account the owner created.
2. **Dashboard**: today's orders and revenue, plus cards for awaiting payment, payments to verify, orders to ship and chats waiting for a person. Each card opens the matching filtered list.
3. **Orders**: filter by status (Payment to verify comes first, because it needs action). Desktop shows a table with CSV export. Phones show cards, with filters in a bottom sheet.
4. **Order detail**: check the items, buyer and delivery address, then move the order on: mark paid, mark shipped (with optional tracking), mark delivered, or cancel. Copy the pay link to resend it.
5. **Chats**: every buyer conversation with the bot, including a Needs reply tab. In a thread, **Take over** pauses the bot so a person can reply, and **Resume** hands the chat back. The buyer's orders sit beside the thread on wide screens. When the buyer last wrote over 24 hours ago, the composer explains that WhatsApp allows a reply only after they write again.
6. **Products**: mark items sold out or hidden, edit details and photos.
7. **User menu** (top right on desktop, **More** on phones): Account and password (changing it signs out other devices), light, dark or auto theme, and Log out.

### Buyer flow

The buyer never signs in to this app. Their side runs on WhatsApp and one web page:

1. Tap a product's order link (or message the shop), and the bot asks for size, quantity, name, address and payment method.
2. For UPI, the bot replies with a **pay link**. The pay page shows the amount, a **Pay with a UPI app** button for phones and a QR code for computers. The buyer pays the seller's own UPI ID directly: OrderPe never holds the money.
3. After paying, the buyer replies PAID in WhatsApp, and the order moves to **Payment to verify** for the seller.
4. Opening the link again after that shows the order's status instead of the pay button.
5. Status updates (paid, shipped with tracking, delivered, cancelled) arrive as WhatsApp messages.

The pay page is rendered by the backend (`/pay/<token>`), and the dev server proxies it. Buyer sign-in and order tracking screens are planned but not part of this app yet.

## Screenshots

Desktop at 1280 px, mobile at 390 px, from seeded demo data. Each section shows the light theme; open **Dark theme** under it for the same screens in dark. The theme follows the device, or the choice in the user menu.

### Sign in (owner and staff)

| Screen | Desktop | Mobile |
|---|---|---|
| Sign in | <img src="docs/screenshots/seller-login-desktop.png" width="560" alt="Sign-in screen on desktop, light"> | <img src="docs/screenshots/seller-login-mobile.png" width="200" alt="Sign-in screen on mobile, light"> |

<details>
<summary>Dark theme</summary>

| Screen | Desktop | Mobile |
|---|---|---|
| Sign in | <img src="docs/screenshots/seller-login-desktop-dark.png" width="560" alt="Sign-in screen on desktop, dark"> | <img src="docs/screenshots/seller-login-mobile-dark.png" width="200" alt="Sign-in screen on mobile, dark"> |

</details>

### Owner

The desktop menu opens from the user chip at the top right; on phones the same options are under **More**.

| Screen | Desktop | Mobile |
|---|---|---|
| Dashboard | <img src="docs/screenshots/owner-dashboard-desktop.png" width="560" alt="Owner dashboard on desktop, light"> | <img src="docs/screenshots/owner-dashboard-mobile.png" width="200" alt="Owner dashboard on mobile, light"> |
| Orders | <img src="docs/screenshots/owner-orders-desktop.png" width="560" alt="Orders list on desktop, light"> | <img src="docs/screenshots/owner-orders-mobile.png" width="200" alt="Orders list on mobile, light"> |
| Order detail | <img src="docs/screenshots/owner-order-detail-desktop.png" width="560" alt="Order detail awaiting payment on desktop, light"> | <img src="docs/screenshots/owner-order-detail-mobile.png" width="200" alt="Order detail awaiting payment on mobile, light"> |
| Chat thread | <img src="docs/screenshots/owner-chat-thread-desktop.png" width="560" alt="Chat thread with the buyer's orders on desktop, light"> | <img src="docs/screenshots/owner-chat-thread-mobile.png" width="200" alt="Chat thread with the buyer's orders on mobile, light"> |
| Products | <img src="docs/screenshots/owner-products-desktop.png" width="560" alt="Product catalogue on desktop, light"> | <img src="docs/screenshots/owner-products-mobile.png" width="200" alt="Product catalogue on mobile, light"> |
| Product detail | <img src="docs/screenshots/owner-product-detail-desktop.png" width="560" alt="Product detail on desktop, light"> | <img src="docs/screenshots/owner-product-detail-mobile.png" width="200" alt="Product detail on mobile, light"> |
| WhatsApp | <img src="docs/screenshots/owner-whatsapp-desktop.png" width="560" alt="WhatsApp connection on desktop, light"> | <img src="docs/screenshots/owner-whatsapp-mobile.png" width="200" alt="WhatsApp connection on mobile, light"> |
| Settings | <img src="docs/screenshots/owner-settings-desktop.png" width="560" alt="Shop settings on desktop, light"> | <img src="docs/screenshots/owner-settings-mobile.png" width="200" alt="Shop settings on mobile, light"> |
| Staff | <img src="docs/screenshots/owner-staff-desktop.png" width="560" alt="Staff management on desktop, light"> | <img src="docs/screenshots/owner-staff-mobile.png" width="200" alt="Staff management on mobile, light"> |
| Account | <img src="docs/screenshots/owner-account-desktop.png" width="560" alt="Account on desktop, light"> | <img src="docs/screenshots/owner-account-mobile.png" width="200" alt="Account on mobile, light"> |
| Menus | <img src="docs/screenshots/owner-user-menu-desktop.png" width="560" alt="Owner user menu on desktop, light"> | <img src="docs/screenshots/owner-more-menu-mobile.png" width="200" alt="Owner More menu on mobile, light"> |

<details>
<summary>Dark theme</summary>

| Screen | Desktop | Mobile |
|---|---|---|
| Dashboard | <img src="docs/screenshots/owner-dashboard-desktop-dark.png" width="560" alt="Owner dashboard on desktop, dark"> | <img src="docs/screenshots/owner-dashboard-mobile-dark.png" width="200" alt="Owner dashboard on mobile, dark"> |
| Orders | <img src="docs/screenshots/owner-orders-desktop-dark.png" width="560" alt="Orders list on desktop, dark"> | <img src="docs/screenshots/owner-orders-mobile-dark.png" width="200" alt="Orders list on mobile, dark"> |
| Order detail | <img src="docs/screenshots/owner-order-detail-desktop-dark.png" width="560" alt="Order detail awaiting payment on desktop, dark"> | <img src="docs/screenshots/owner-order-detail-mobile-dark.png" width="200" alt="Order detail awaiting payment on mobile, dark"> |
| Chat thread | <img src="docs/screenshots/owner-chat-thread-desktop-dark.png" width="560" alt="Chat thread with the buyer's orders on desktop, dark"> | <img src="docs/screenshots/owner-chat-thread-mobile-dark.png" width="200" alt="Chat thread with the buyer's orders on mobile, dark"> |
| Products | <img src="docs/screenshots/owner-products-desktop-dark.png" width="560" alt="Product catalogue on desktop, dark"> | <img src="docs/screenshots/owner-products-mobile-dark.png" width="200" alt="Product catalogue on mobile, dark"> |
| Product detail | <img src="docs/screenshots/owner-product-detail-desktop-dark.png" width="560" alt="Product detail on desktop, dark"> | <img src="docs/screenshots/owner-product-detail-mobile-dark.png" width="200" alt="Product detail on mobile, dark"> |
| WhatsApp | <img src="docs/screenshots/owner-whatsapp-desktop-dark.png" width="560" alt="WhatsApp connection on desktop, dark"> | <img src="docs/screenshots/owner-whatsapp-mobile-dark.png" width="200" alt="WhatsApp connection on mobile, dark"> |
| Settings | <img src="docs/screenshots/owner-settings-desktop-dark.png" width="560" alt="Shop settings on desktop, dark"> | <img src="docs/screenshots/owner-settings-mobile-dark.png" width="200" alt="Shop settings on mobile, dark"> |
| Staff | <img src="docs/screenshots/owner-staff-desktop-dark.png" width="560" alt="Staff management on desktop, dark"> | <img src="docs/screenshots/owner-staff-mobile-dark.png" width="200" alt="Staff management on mobile, dark"> |
| Account | <img src="docs/screenshots/owner-account-desktop-dark.png" width="560" alt="Account on desktop, dark"> | <img src="docs/screenshots/owner-account-mobile-dark.png" width="200" alt="Account on mobile, dark"> |
| Menus | <img src="docs/screenshots/owner-user-menu-desktop-dark.png" width="560" alt="Owner user menu on desktop, dark"> | <img src="docs/screenshots/owner-more-menu-mobile-dark.png" width="200" alt="Owner More menu on mobile, dark"> |

</details>

### Staff (seller team)

Same screens as the owner, without WhatsApp, Settings and Staff.

| Screen | Desktop | Mobile |
|---|---|---|
| Dashboard | <img src="docs/screenshots/staff-dashboard-desktop.png" width="560" alt="Staff dashboard on desktop, light"> | <img src="docs/screenshots/staff-dashboard-mobile.png" width="200" alt="Staff dashboard on mobile, light"> |
| Orders | <img src="docs/screenshots/staff-orders-desktop.png" width="560" alt="Staff orders list on desktop, light"> | <img src="docs/screenshots/staff-orders-mobile.png" width="200" alt="Staff orders list on mobile, light"> |
| Chats | <img src="docs/screenshots/staff-chats-desktop.png" width="560" alt="Staff chats list on desktop, light"> | <img src="docs/screenshots/staff-chats-mobile.png" width="200" alt="Staff chats list on mobile, light"> |
| Products | <img src="docs/screenshots/staff-products-desktop.png" width="560" alt="Staff products on desktop, light"> | <img src="docs/screenshots/staff-products-mobile.png" width="200" alt="Staff products on mobile, light"> |
| Menus | <img src="docs/screenshots/staff-user-menu-desktop.png" width="560" alt="Staff user menu on desktop, light"> | <img src="docs/screenshots/staff-more-menu-mobile.png" width="200" alt="Staff More menu on mobile, light"> |

<details>
<summary>Dark theme</summary>

| Screen | Desktop | Mobile |
|---|---|---|
| Dashboard | <img src="docs/screenshots/staff-dashboard-desktop-dark.png" width="560" alt="Staff dashboard on desktop, dark"> | <img src="docs/screenshots/staff-dashboard-mobile-dark.png" width="200" alt="Staff dashboard on mobile, dark"> |
| Orders | <img src="docs/screenshots/staff-orders-desktop-dark.png" width="560" alt="Staff orders list on desktop, dark"> | <img src="docs/screenshots/staff-orders-mobile-dark.png" width="200" alt="Staff orders list on mobile, dark"> |
| Chats | <img src="docs/screenshots/staff-chats-desktop-dark.png" width="560" alt="Staff chats list on desktop, dark"> | <img src="docs/screenshots/staff-chats-mobile-dark.png" width="200" alt="Staff chats list on mobile, dark"> |
| Products | <img src="docs/screenshots/staff-products-desktop-dark.png" width="560" alt="Staff products on desktop, dark"> | <img src="docs/screenshots/staff-products-mobile-dark.png" width="200" alt="Staff products on mobile, dark"> |
| Menus | <img src="docs/screenshots/staff-user-menu-desktop-dark.png" width="560" alt="Staff user menu on desktop, dark"> | <img src="docs/screenshots/staff-more-menu-mobile-dark.png" width="200" alt="Staff More menu on mobile, dark"> |

</details>

### Buyer

The pay page is rendered by the backend and has one light design.

| Screen | Desktop | Mobile |
|---|---|---|
| Pay page, awaiting payment | <img src="docs/screenshots/buyer-pay-awaiting-desktop.png" width="560" alt="UPI pay page with pay button and QR code on desktop, light"> | <img src="docs/screenshots/buyer-pay-awaiting-mobile.png" width="200" alt="UPI pay page with pay button and QR code on mobile, light"> |
| Pay page, after the buyer says paid | <img src="docs/screenshots/buyer-pay-claimed-desktop.png" width="560" alt="Pay page showing payment claimed on desktop, light"> | <img src="docs/screenshots/buyer-pay-claimed-mobile.png" width="200" alt="Pay page showing payment claimed on mobile, light"> |

The buyer's WhatsApp conversation with the bot appears in the seller's chat thread above.

## Run it locally

You need Node 20.19+ or 22.12+ and the OrderPe backend running on `http://localhost:8100`. The dev server proxies `/api`, `/pay` and `/media` to it.

```bash
npm install
npm run dev        # http://localhost:5173
```

Sign in with a seller account from your backend. Demo accounts come from the backend's seed script. No credentials are stored in this repo.

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server with the API proxy |
| `npm run build` | Type-check, then build the PWA into `dist/` |
| `npm run preview` | Serve the production build |
| `npm run typecheck` | TypeScript only |
| `npm test` | Unit tests (Vitest) |

The Nova design-system packages (`@stgai/nova-tokens`, `@stgai/nova-ui`) are proprietary and not in this repo. Before `npm install`, copy `nova-tokens.tgz` and `nova-ui.tgz` into `vendor/` (ask the design-system team for them).

## Project layout

```
src/
  main.tsx          app root: theme, query client, toaster
  router.tsx        routes, sign-in guard, owner-only guard
  screens/          one file per screen (Dashboard, OrdersList, OrderDetail, ChatsList, ChatThread, Products, ...)
  components/ui.tsx shared pieces: status badge, page header, logo, empty and error states
  lib/              API client and error handling, session, formatting (₹, phone numbers, IST times), types
docs/
  design-decisions.md  settled design choices
  screenshots/         images used in this README
```

## License

[MIT](LICENSE). The Nova design-system packages are not covered: they are proprietary and not part of this repo.
