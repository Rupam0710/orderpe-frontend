// Chat helpers (§2.5, §3.4, §3.5): pure, so they're tested in lib.test.ts.
import { phone } from "./format";
import type { Contact, ContactRow, Message, MessageType, PausedReason } from "./types";

/** §8 chats list copy. A null reason is a pause from before the field existed. */
export const PAUSED: Record<PausedReason | "unknown", string> = {
  asked: "Asked for a person",
  not_understood: "Bot didn't understand",
  daily_cap: "Daily bot limit",
  takeover: "Taken over",
  unknown: "Bot paused",
};

const TYPE_LABEL: Record<MessageType, string> = {
  text: "",
  image: "Photo",
  location: "Location",
  template: "Template message",
  other: "Unsupported message",
};

/** List preview: the text, or "Photo" etc. when there's none; "You: " for outbound. */
export function preview(m: ContactRow["last_message"]): string {
  if (!m) return "No messages";
  const body = m.text?.replace(/\s+/g, " ").trim() || TYPE_LABEL[m.type] || "Message";
  return m.direction === "out" ? `You: ${body}` : body;
}

export const isErased = (c: Pick<Contact, "phone">) => c.phone.startsWith("erased-");
/** Name, else the formatted number; erased buyers (§2.5) have neither. */
export const contactName = (c: Pick<Contact, "name" | "phone">) => (isErased(c) ? "Erased buyer" : c.name || phone(c.phone));

const DAY = 24 * 3_600_000;

/** Hours left in WhatsApp's 24 h reply window, or 0 when it's closed. */
export function windowHoursLeft(lastInboundAt: string | null, now = Date.now()): number {
  if (!lastInboundAt) return 0;
  return Math.max(0, (Date.parse(lastInboundAt) + DAY - now) / 3_600_000);
}

/** Merge fetched messages into the held ones: newer copies win by id (status ticks), oldest first. */
export function mergeMessages(held: Message[], incoming: Message[]): Message[] {
  if (!incoming.length) return held;
  const byId = new Map(held.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => a.id - b.id);
}
