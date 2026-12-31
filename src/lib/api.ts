// One fetch wrapper for the whole app (§1, §2.1). Seller and buyer tokens are separate
// audiences; public calls (/api/pay) carry no token. Same origin only: no CORS (§9 Q10).

export type Audience = "seller" | "buyer" | "public";

const KEY = { seller: "orderpe.seller.token", buyer: "orderpe.buyer.token" } as const;

export const tokens = {
  get: (a: Exclude<Audience, "public">) => localStorage.getItem(KEY[a]),
  set: (a: Exclude<Audience, "public">, t: string) => localStorage.setItem(KEY[a], t),
  clear: (a: Exclude<Audience, "public">) => localStorage.removeItem(KEY[a]),
};

/** The normalised error every screen reads. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public field?: string,
    public reason?: string,
    /** Seconds, from Retry-After or the body's retry_after (429). */
    public retryAfter?: number,
    public attemptsLeft?: number,
  ) {
    super(message);
  }
}

type Detail =
  | string
  | { field?: string; message?: string; reason?: string; retry_after?: number; attempts_left?: number }
  | { loc: (string | number)[]; msg: string; type?: string; ctx?: Record<string, number> }[];

const sentence = (m: string) => m.charAt(0).toUpperCase() + m.slice(1);

/** Plain words for pydantic's common error types; anything else keeps the server's msg. */
const PYDANTIC: Record<string, (c: Record<string, number>) => string> = {
  greater_than_equal: (c) => `Must be at least ${c.ge}`,
  less_than_equal: (c) => `Must be ${c.le} or less`,
  greater_than: (c) => `Must be more than ${c.gt}`,
  less_than: (c) => `Must be less than ${c.lt}`,
  string_too_short: (c) => (c.min_length === 1 ? "Can't be empty" : `Use at least ${c.min_length} characters`),
  string_too_long: (c) => `Use at most ${c.max_length} characters`,
  missing: () => "Required",
  int_parsing: () => "Enter a whole number",
  int_from_float: () => "Enter a whole number",
};

export function normaliseError(status: number, body: unknown, retryAfterHeader?: string | null): ApiError {
  const detail = (body as { detail?: Detail } | null)?.detail;
  const header = retryAfterHeader ? Number(retryAfterHeader) : undefined;
  if (typeof detail === "string") return new ApiError(status, detail, undefined, undefined, header);
  if (Array.isArray(detail) && detail.length) {
    const d = detail[0];
    const msg = (d.type && PYDANTIC[d.type]?.(d.ctx ?? {})) || d.msg.replace(/^Value error, /, "");
    return new ApiError(status, msg, String(d.loc[d.loc.length - 1]));
  }
  if (detail && typeof detail === "object" && !Array.isArray(detail)) {
    return new ApiError(
      status,
      // The backend's validators prefix "name: " (e.g. "vpa: must look like name@bank"); the inline field label already says it.
      detail.field && detail.message ? sentence(detail.message.replace(/^[a-z_]+: /, "")) : detail.message ?? detail.reason ?? "Something went wrong",
      detail.field,
      detail.reason,
      detail.retry_after ?? header,
      detail.attempts_left,
    );
  }
  if (status === 413) return new ApiError(status, "Request body too large");
  return new ApiError(status, status >= 500 ? "Server error. Try again." : `Request failed (${status})`);
}

/** Set once at startup: what a 401 does for each audience (clear, redirect). */
export const onUnauthorized: Partial<Record<Audience, () => void>> = {};

type Opts = {
  method?: string;
  query?: Record<string, string | number | boolean | undefined | null>;
  json?: unknown;
  body?: BodyInit;
  headers?: Record<string, string>;
};

async function send(aud: Audience, path: string, o: Opts = {}): Promise<Response> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(o.query ?? {})) if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  const url = qs.size ? `${path}?${qs}` : path;
  const headers: Record<string, string> = { ...o.headers };
  if (aud !== "public") {
    const t = tokens.get(aud);
    if (t) headers.Authorization = `Bearer ${t}`;
  }
  if (o.json !== undefined) headers["Content-Type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(url, { method: o.method ?? "GET", headers, body: o.json !== undefined ? JSON.stringify(o.json) : o.body });
  } catch {
    throw new ApiError(0, "Can't reach OrderPe. Check your connection and try again.");
  }
  if (res.ok) return res;

  const body = await res.json().catch(() => null);
  const err = normaliseError(res.status, body, res.headers.get("Retry-After"));
  // A 401 from login means wrong credentials, not an expired session (§1).
  if (res.status === 401 && aud !== "public" && !path.startsWith("/api/auth/login")) {
    tokens.clear(aud);
    onUnauthorized[aud]?.();
  }
  throw err;
}

export async function call<T>(aud: Audience, path: string, o?: Opts): Promise<T> {
  const res = await send(aud, path, o);
  return res.status === 204 ? (undefined as T) : res.json();
}

/** For list routes that send X-Total-Count (§2.0). */
export async function callList<T>(aud: Audience, path: string, o?: Opts): Promise<{ items: T[]; total: number }> {
  const res = await send(aud, path, o);
  const items: T[] = await res.json();
  return { items, total: Number(res.headers.get("X-Total-Count") ?? items.length) };
}

/** CSV export needs the bearer header, so fetch it and save the blob (§2.7). */
export async function download(aud: Audience, path: string, o?: Opts): Promise<{ truncated: boolean }> {
  const res = await send(aud, path, o);
  const blob = await res.blob();
  const name = /filename="?([^";]+)/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "export.csv";
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: name });
  a.click();
  URL.revokeObjectURL(a.href);
  return { truncated: res.headers.get("X-Export-Truncated") === "true" };
}
