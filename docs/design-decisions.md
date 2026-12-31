# Design decisions

Owner decisions on the Unslop review (plans 001 and 002), 31 Dec 2026. Later reviews should treat these as settled.

## Touch sizes (plan 001)

- Nova is not changed. Desktop keeps Nova's own control sizes: default Buttons and Inputs are 32 px (`md:h-8`), `sm` 28 px, `lg` 40 px.
- Phones (below 768 px) get 44 px targets in this app:
  - Nova Buttons and Inputs: `h-11 md:h-*` on the instance.
  - Nova link-variant buttons: `min-h-11 md:min-h-0`, because Nova's `h-auto!` overrides `height` but not `min-height`.
  - Controls Nova gives no size prop (the dialog and sheet close ×, SegmentedControl items, the Composer box and Send): one phone-only block in `src/index.css`.
- Press feedback (KR-10): every Nova Button scales to 0.96 while pressed, through an app-side rule in `src/index.css` (owner-approved, 31 Dec 2026). It is off under reduced motion.
- `src/index.css` also patches a Nova bug: its loading spinner trips the icon padding, so a busy text-only button narrowed by 4 px. Delete that patch when Nova fixes it.

## Logo (002 A)

Superseded 31 Dec 2026: the owner asked for a new logo. OrderPe's mark is now `OrderPeLogo` in `src/components/ui.tsx`. It is original artwork: a shopping bag with an order-confirmed tick and an amber "new order" dot, on Nova's `--logo-*` gradient, with the wordmark "Order" plus "Pe" in `text-brand`. `public/icon.svg` is the same drawing with the teal colours inlined. It deliberately borrows nothing from other marketplaces' trademarks.

## Spec deviations (002 B)

| # | Decision | Status |
|---|---|---|
| B1 | Build the spec's Chats layout | Done. From 768 px the list sits beside the thread; from 1280 px the buyer's orders are in a right rail. Below 768 px one pane at a time. |
| B2 | Keep the custom `Bubble` | Decided: keep it. Nova `ChatBubbles` is an AI-assistant component ("You said" / "Assistant said", Copy, Edit, Regenerate) with no read ticks and no image or location messages. |
| B3 | Keep the hand-written tables | Decided: keep them. Nova `DataTable` cells take only plain text or numbers and it has no row click, so the stock switch, row links and buttons would not fit. |
| B4 | Theme switch in Settings | Done. Appearance is now in Settings, not on Account. Settings is owner-only, so staff on desktop can't change the theme; on phones everyone can, from the More sheet. |

## Money columns (002 C)

Exception to TY-1: `tabular-nums` stays on the four right-aligned money columns (Orders table total, Products table price, and the Order detail line totals and order total), so the digits line up. Everywhere else numerals are plain.

## Visual refresh (31 Dec 2026)

The owner asked for a fuller, livelier look with product photos. This overrides the plain look the Unslop review left, and the README's "no gradients or animation" finding no longer applies. Later reviews should keep it.

- **Gradients:** from Nova tokens only. `--hero-grad` is used on the Dashboard hero, the Login screen and the phone top bar. The hero blooms sit behind every screen (`body`) and drift on hero panels.
- **Motion** (`src/index.css`; all of it is off under reduced motion):
  - Staggered entrance (`.rise`). It replays on a section change only, not between chat threads.
  - Hover lift on cards (`.lift`, transform only, so the 0.96 press rule is untouched).
  - Photo zoom on hover.
  - Pulsing live dots.
  - Count-up figures on the Dashboard. They glide to the new value when the 30 s poll changes it.
- **Products:** a photo grid replaces the Products table and the mobile cards on every width (supersedes B3 for Products; the Orders table stays). It shows `image_url`. A product without a photo, or whose photo fails to load, gets a colour tile from Nova's fixed chart hues with its code.
- **Dashboard:** a hero shows the shop, the channel state, and today's revenue and orders. Below it are four action stats, the 5 latest orders and a 6-product photo strip.
- **Orders:** the table and phone cards show buyer avatars and photo stacks of the ordered items (photos looked up by product code), and rows rise in. Order detail has a hero header, Nova `Stepper` progress (UPI: awaiting → to verify → paid → shipped → delivered; COD: confirmed → shipped → delivered; none for cancelled), photo line items, and each section as a card (supersedes plan 004 for this screen).
- **Chats:** soft avatars, with a pulsing dot when the buyer asked for a person or the bot didn't understand. The thread has a sticky glass header, outgoing bubbles on `--hero-grad`, new messages rising in, a translucent composer band and a carded orders rail with item photos.
- **Settings:** a hero summarises the saved shop settings as chips. Each section is a card (title with icon, Save in a footer bar) in a two-column grid on desktop, and the templates card spans both columns.
- **WhatsApp:** a hero shows the connection state with a live dot, replacing the header badge. The Stepper and the current step are cards. The two connection choices sit side by side with icons and tags. The QR code sits in a gradient frame and stays white inside, so scanners get their quiet zone. The connected state lists the number, connection type and bot state.
- **Staff:** a team hero shows the head count and what staff can and can't do. Members are cards in a grid with an avatar and role badge, owner first. Staff cards carry the password-reset and remove actions in a footer. A dashed "Add a team member" tile ends the grid and replaces the one-member empty state.
- **Account:** a profile hero shows the avatar, email, role and shop. The password card has a live length meter against the 10-character minimum. A "Your access" card shows the role and shop, what that role allows, and Log out. The theme switch stays in Settings (B4).

## Warm surfaces, sticky header and footer (31 Dec 2026)

The owner asked for warmer, contrasting colours instead of white and black, and a sticky header and footer like a storefront. This overrides the white and slate surfaces above.

- **Palette, through `createTheme` only** (`src/lib/theme.ts`): cream page, ivory cards, a sand sidebar with peacock nav text, espresso headings and warm-brown body text. Dark mode uses espresso surfaces and a deep peacock sidebar instead of near-black. The hero gradient is peacock instead of Nova's indigo. The brand stays peacock: a coral primary would sit next to the orange warn chips and the red Cancel button.
- **Sticky header** (`AppShell.tsx`): a bar with the breadcrumb and the signed-in user's menu (account, shop settings, theme, log out) on desktop; on phones, the hero top bar sticks and shows "Bot on" or "Bot paused".
- **WhatsApp strip:** a burnt-orange strip (Nova `--orange-700`, white text over 5:1) above the header, on every page and both layouts, only while WhatsApp isn't connected. It has a Connect link for the owner and replaces the yellow in-page banner. Hidden while connected, because a line that never changes becomes noise. Its height is `--shell-top` in `src/index.css`. The screens' own sticky parts (chat list, chat header, buyer orders rail, product info) sit below it.
- **Footer:** desktop only, pinned to the bottom of short pages. On phones the tab bar is the footer.
