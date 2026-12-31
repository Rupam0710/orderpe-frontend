import type { OrderStatus, SendRefusedReason } from "./types";

type Tone = "success" | "warning" | "destructive"; // Nova Badge variants for ok / warn / bad

/**
 * §3.1 labels and tones; the label is always shown with the colour.
 * `notifies`: the buyer gets a WhatsApp message on entering this status.
 */
export const STATUS: Record<OrderStatus, { label: string; tone: Tone; action: string; done: string; empty: string; notifies: boolean }> = {
  awaiting_payment: { label: "Awaiting payment", tone: "warning", action: "Mark unpaid", done: "Marked awaiting payment", empty: "No orders awaiting payment", notifies: false },
  payment_claimed: { label: "Payment to verify", tone: "warning", action: "Buyer says paid", done: "Marked payment to verify", empty: "No payments to verify", notifies: false },
  confirmed: { label: "Confirmed (COD)", tone: "success", action: "Confirm", done: "Confirmed", empty: "No confirmed COD orders", notifies: false },
  paid: { label: "Paid", tone: "success", action: "Mark paid", done: "Marked paid", empty: "No paid orders waiting to ship", notifies: true },
  shipped: { label: "Shipped", tone: "success", action: "Mark shipped", done: "Marked shipped", empty: "No orders on the way", notifies: true },
  delivered: { label: "Delivered", tone: "success", action: "Mark delivered", done: "Marked delivered", empty: "No delivered orders yet", notifies: true },
  cancelled: { label: "Cancelled", tone: "destructive", action: "Cancel order", done: "Order cancelled", empty: "No cancelled orders", notifies: true },
};

/** §3.7 copy for send refusals. */
export const REFUSED: Record<SendRefusedReason, string> = {
  no_channel: "WhatsApp isn't connected. Connect it in WhatsApp settings.",
  outside_window: "The buyer last wrote over 24 h ago. WhatsApp only allows a reply after they message again.",
  not_opted_in: "The buyer hasn't opted in to these messages.",
  gateway_error: "Couldn't send. Try again.",
  erased: "This buyer's data was erased, so they can't be messaged.",
};
