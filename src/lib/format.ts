// Display formats (§8 Formats). Money is integer paise in every API response.

const inrFull = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const inrWhole = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const inrCompact = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", notation: "compact", maximumFractionDigits: 2 });

/** Big stat-card figure, short enough for a half-width card at 360px: ₹99,999, then ₹5.12L, ₹1.23Cr. */
export function inrStat(paise: number): string {
  return Math.round(paise / 100) >= 100_000 ? inrCompact.format(paise / 100) : inrWhole.format(paise / 100);
}

/** ₹1,698.00. With `short`, drop .00 when there are no paise (lists): ₹1,698, but ₹349.50 stays. */
export function inr(paise: number, short = false): string {
  return (short && paise % 100 === 0 ? inrWhole : inrFull).format(paise / 100);
}

/** +919811110001 → +91 98111 10001. Other countries are shown as stored. */
export function phone(e164: string | null | undefined): string {
  if (!e164) return "";
  const m = /^\+91(\d{5})(\d{5})$/.exec(e164);
  return m ? `+91 ${m[1]} ${m[2]}` : e164;
}

export const waLink = (e164: string) => `https://wa.me/${e164.replace(/\D/g, "")}`;

/** From the server's age_hours: "just now", "25 min ago", "5 h ago", "3 d ago". */
export function ago(hours: number): string {
  if (hours < 1 / 60) return "just now";
  if (hours < 1) return `${Math.round(hours * 60)} min ago`;
  if (hours < 24) return `${Math.floor(hours)} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}

export const agoFrom = (iso: string, now = Date.now()) => ago((now - Date.parse(iso)) / 3_600_000);

const istDateTime = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

/** Absolute time in IST: "30 Dec 2026, 1:12 pm". */
export const dateTime = (iso: string) => istDateTime.format(new Date(iso));
