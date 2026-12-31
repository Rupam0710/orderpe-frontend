import { useId, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, AlertAction, AlertDescription, AlertTitle, Badge, Button } from "@stgai/nova-ui";
import { STATUS } from "../lib/status";
import { call } from "../lib/api";
import type { Order, OrderStatus, Product } from "../lib/types";

/** Tone plus text label, never colour alone (§3.1). */
export function StatusBadge({ status }: { status: OrderStatus }) {
  const s = STATUS[status];
  return <Badge variant={s.tone}>{s.label}</Badge>;
}

/** The uppercase label above a stat or a detail section. */
export function SectionLabel({ children, as: As = "p" }: { children: ReactNode; as?: "p" | "h2" }) {
  return <As className="text-caption font-bold uppercase tracking-eyebrow-wide text-section-label">{children}</As>;
}

export function PageHeader({ title, actions, children }: { title: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl">{title}</h1>
        {children}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function ErrorState({ error, onRetry, title = "Couldn't load this" }: { error: unknown; onRetry?: () => void; title?: string }) {
  return (
    <Alert variant="destructive" role="alert">
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>{error instanceof Error ? error.message : "Something went wrong."}</AlertDescription>
      {onRetry && (
        <AlertAction>
          <Button size="sm" variant="outline" onClick={onRetry}>Retry</Button>
        </AlertAction>
      )}
    </Alert>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="relative flex flex-col items-center gap-2 overflow-hidden rounded-card border border-dashed bg-card px-6 py-16 text-center">
      <span aria-hidden className="bloom inset-x-0 -top-16 mx-auto size-48 bg-hero-bloom-cool opacity-60" />
      <p className="relative font-display text-lead text-heading">{title}</p>
      {children && <div className="relative text-ui text-muted-foreground">{children}</div>}
    </div>
  );
}

// Nova's fixed chart hues (same in both themes), darkened toward the corner so white text keeps 3:1 at display size.
const TINTS = ["--chart-1", "--chart-2", "--chart-3", "--chart-4", "--chart-5"];

/** The product's photo, or a colour tile with its code when there is none or it fails to load. */
export function ProductPhoto({ code, name, src, className = "", compact = false, natural = false }: { code: string; name: string; src: string | null; className?: string; compact?: boolean; natural?: boolean }) {
  const [broken, setBroken] = useState<string | null>(null);
  if (src && broken !== src) {
    return <img src={src} alt={`Photo of ${name}`} loading="lazy" onError={() => setBroken(src)} className={`size-full object-cover object-top ${natural ? "h-auto!" : ""} ${className}`} />;
  }
  const c = `var(${TINTS[[...code].reduce((h, ch) => h + ch.charCodeAt(0), 0) % TINTS.length]})`;
  return (
    <div
      aria-hidden
      className={`relative grid size-full place-items-center overflow-hidden ${natural ? "aspect-4/5" : ""} ${className}`}
      style={{ background: `linear-gradient(135deg, ${c}, color-mix(in oklab, ${c} 55%, black))` }}
    >
      {!compact && <span className="absolute -right-6 -top-6 size-24 rounded-full bg-on-hero/15" />}
      {!compact && <span className="absolute -bottom-10 -left-8 size-32 rounded-full bg-on-hero/10" />}
      <span className={`relative font-display font-bold tracking-heading text-on-hero ${compact ? "text-caption" : "text-3xl"}`}>{code}</span>
    </div>
  );
}

/** Products by code, from the cached Products list, so order lines can show photos. */
export function useProductsByCode() {
  const q = useQuery({ queryKey: ["products"], queryFn: () => call<Product[]>("seller", "/api/products"), staleTime: 60_000 });
  return new Map(q.data?.map((p) => [p.code, p]));
}

/** Overlapping photo stack for an order's lines: up to three, then "+n". */
export function ItemThumbs({ items, size = "size-10" }: { items: Order["items"]; size?: string }) {
  const byCode = useProductsByCode();
  const shown = items.slice(0, 3);
  return (
    <span aria-hidden className="flex shrink-0 -space-x-3">
      {shown.map((i, n) => (
        <span key={n} className={`${size} overflow-hidden rounded-card-sm border-2 border-card shadow-card`}>
          <ProductPhoto code={i.code} name={i.name} src={byCode.get(i.code)?.image_url ?? null} compact />
        </span>
      ))}
      {items.length > 3 && (
        <span className={`${size} grid place-items-center rounded-card-sm border-2 border-card bg-muted text-caption font-semibold text-heading`}>+{items.length - 3}</span>
      )}
    </span>
  );
}

/** Buyer initial on Nova's hero gradient (fixed in both themes, so white text keeps its contrast). */
export function BuyerAvatar({ name, className = "size-10 text-ui" }: { name: string; className?: string }) {
  return (
    <span aria-hidden className={`bg-hero grid shrink-0 place-items-center rounded-full font-display font-bold ${className}`}>
      {name.trim().charAt(0).toUpperCase() || "#"}
    </span>
  );
}

/**
 * OrderPe's mark: a shopping bag with an order-confirmed tick and an amber "new order" dot, on Nova's logo gradient.
 * Original artwork (owner request, 31 Dec 2026). public/icon.svg is the same drawing with the colours inlined.
 */
export function OrderPeLogo({ size = 32, wordmark = true, className = "" }: { size?: number; wordmark?: boolean; className?: string }) {
  const id = useId(); // unique gradient id: the sidebar copy is display:none on phones, which breaks a shared url(#…)
  return (
    <span className={`group/logo inline-flex items-center gap-2.5 ${className}`}>
      <svg width={size} height={size} viewBox="0 0 32 32" role="img" aria-label="OrderPe" className="logo-mark shrink-0 drop-shadow-sm">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: "var(--logo-1)" }} />
            <stop offset="0.55" style={{ stopColor: "var(--logo-2)" }} />
            <stop offset="1" style={{ stopColor: "var(--logo-3)" }} />
          </linearGradient>
        </defs>
        <rect width="32" height="32" rx="9" fill={`url(#${id})`} />
        <g fill="none" style={{ stroke: "var(--on-hero)" }} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 11.5h14l-1 11.2a2.2 2.2 0 0 1-2.2 2H12.2a2.2 2.2 0 0 1-2.2-2z" />
          <path d="M12.6 11.5v-1.4a3.4 3.4 0 0 1 6.8 0v1.4" />
          <path d="M12.8 17.6l2.2 2.2 4.2-4.4" />
        </g>
        <circle cx="25" cy="7" r="3.4" style={{ fill: "var(--amber-500)", stroke: "var(--on-hero)" }} strokeWidth="1.6" className="logo-dot" />
      </svg>
      {wordmark && (
        <span aria-hidden className="font-display text-lead font-bold tracking-heading text-heading">
          Order<span className="text-brand">Pe</span>
        </span>
      )}
    </span>
  );
}
