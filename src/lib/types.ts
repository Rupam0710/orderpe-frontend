// Response shapes from docs/backend-handoff.md §2–§3, checked against the live API on 2026-12-30.

export type Role = "owner" | "staff";
export type ChannelStatus = "none" | "connecting" | "connected" | "needs_qr" | "disconnected";

export type Me = {
  id: number;
  email: string;
  role: Role;
  tenant_id: number;
  tenant: { name: string };
  channel: { provider: "official" | "unofficial" | null; status: ChannelStatus; phone: string | null };
};

export const ORDER_STATUSES = [
  "awaiting_payment",
  "payment_claimed",
  "confirmed",
  "paid",
  "shipped",
  "delivered",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type Location = { lat: number; lng: number; name: string | null; address: string | null };

export type Order = {
  id: number;
  number: number;
  status: OrderStatus;
  payment_method: "upi" | "cod";
  total_paise: number;
  buyer: { contact_id: number; name: string; phone: string };
  address: string | null;
  location: Location | null;
  tracking: string | null;
  created_at: string;
  updated_at: string;
  age_hours: number;
  items: { code: string; name: string; option: string | null; quantity: number; unit_price_paise: number; line_total_paise: number }[];
  allowed_next: OrderStatus[];
  pay_link: string | null;
};

/** §2.6 response. `order_link` is null while the channel has no phone. */
export type Product = {
  id: number;
  code: string;
  name: string;
  price_paise: number;
  description: string | null;
  image_url: string | null;
  /** Main photo first, then the extras (§2.6, up to 6). */
  images: string[];
  options: string[];
  hidden: boolean;
  sold_out: boolean;
  order_link: string | null;
};

/** §2.6 ProductIn: PUT is a full replace, so every field is always sent. Price in rupees. */
export type ProductIn = Omit<Product, "id" | "price_paise" | "order_link" | "images"> & { price: string };

export type PausedReason = "asked" | "not_understood" | "daily_cap" | "takeover";

/** §3.4. `order_count` and `last_message` come from the list endpoint only. */
export type Contact = {
  id: number;
  phone: string;
  name: string | null;
  last_inbound_at: string | null;
  opt_in: "unknown" | "in" | "out";
  bot_paused_until: string | null;
  paused_reason: PausedReason | null;
};

export type MessageType = "text" | "image" | "location" | "template" | "other";

/** §3.5. */
export type Message = {
  id: number;
  direction: "in" | "out";
  type: MessageType;
  text: string | null;
  media_url: string | null;
  location: Location | null;
  status: "received" | "sent" | "delivered" | "read" | "failed";
  category: "service" | "utility" | "marketing" | null;
  created_at: string;
};

export type ContactRow = Contact & {
  order_count: number;
  last_message: Pick<Message, "id" | "direction" | "type" | "text" | "created_at"> | null;
};

export type SendRefusedReason = "no_channel" | "outside_window" | "not_opted_in" | "gateway_error" | "erased";

export type StatusChange = { status: OrderStatus; buyer_notified: boolean; not_notified_reason: SendRefusedReason | null };

/** §2.7a. Counts are all-time except `today` (from IST midnight). */
export type Dashboard = {
  today: { orders: number; revenue_paise: number };
  awaiting_payment: { count: number; total_paise: number };
  payment_claimed: number;
  to_ship: number;
  pending_handoffs: number;
  channel: Me["channel"];
  tz: string;
};

export type TemplateEvent = "order_paid" | "order_shipped" | "order_delivered" | "order_cancelled" | "payment_reminder";

/** §2.3 Settings. PATCH takes any subset; `template_map` replaces the whole map. */
export type Settings = {
  id: number;
  name: string;
  vpa: string;
  payee_name: string;
  cod_allowed: boolean;
  reminder_delay_hours: number;
  bot_daily_cap: number;
  template_map: Partial<Record<TemplateEvent, { name: string; language: string }>>;
};

/** §2.4. `ban_risk_notice` is set while there is no channel or it is unofficial. */
export type Channel = Me["channel"] & { ban_risk_notice: string | null };
