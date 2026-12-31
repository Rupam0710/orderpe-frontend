import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, linkOptions, type LinkOptions } from "@tanstack/react-router";
import { Skeleton, SurfaceCard } from "@stgai/nova-ui";
import { ArrowRight, Clock, MessageCircle, ShieldCheck, Truck, type LucideIcon } from "lucide-react";
import { call, callList } from "../lib/api";
import { ago, inr, inrStat } from "../lib/format";
import type { Me, Order, Product, Dashboard as Summary } from "../lib/types";
import { EmptyState, ErrorState, ProductPhoto, SectionLabel, StatusBadge } from "../components/ui";
import { itemsSummary } from "./OrdersList";

const RECENT = 5;

export function Dashboard() {
  const qc = useQueryClient();
  const me = qc.getQueryData<Me>(["me"]);
  const q = useQuery({
    queryKey: ["dashboard"],
    queryFn: async () => {
      const d = await call<Summary>("seller", "/api/dashboard");
      // Keep the shell's channel banner (read from /me) as fresh as this 30 s poll.
      qc.setQueryData<Me>(["me"], (m) => m && { ...m, channel: d.channel });
      return d;
    },
    refetchInterval: 30_000,
  });
  // Recent orders; its total also tells an all-zero day apart from a shop with no order yet.
  const recent = useQuery({
    queryKey: ["orders", { limit: RECENT, offset: 0 }],
    queryFn: () => callList<Order>("seller", "/api/orders", { query: { limit: RECENT } }),
    refetchInterval: 30_000,
  });
  const products = useQuery({ queryKey: ["products"], queryFn: () => call<Product[]>("seller", "/api/products") });
  const d = q.data;

  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} title="Couldn't load your dashboard" />;

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <Hero name={me?.tenant.name} d={d} />

      {!d || recent.isPending ? (
        <StatsSkeleton />
      ) : recent.data?.total === 0 ? (
        <EmptyState title="No orders yet">
          Share a product's order link on Instagram. <Link to="/products" className="font-semibold text-brand underline">Go to Products</Link>
        </EmptyState>
      ) : (
        <>
          <ul className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
            <Stat i={0} icon={Clock} label="Awaiting payment" value={d.awaiting_payment.count} note={`${inr(d.awaiting_payment.total_paise, true)} due`}
              link={linkOptions({ to: "/orders", search: { status: "awaiting_payment" } })} />
            <Stat i={1} icon={ShieldCheck} label="Payments to verify" value={d.payment_claimed} note="Buyer says paid"
              link={linkOptions({ to: "/orders", search: { status: "payment_claimed" } })} />
            {/* The list filters one status at a time, so this card links to both lists (Backend request: several statuses). */}
            <Stat i={2} icon={Truck} label="To ship" value={d.to_ship} note={
              <span className="flex flex-wrap gap-x-3">
                <Link to="/orders" search={{ status: "paid" }} className={inlineLink}>Paid</Link>
                <Link to="/orders" search={{ status: "confirmed" }} className={inlineLink}>COD confirmed</Link>
              </span>
            } />
            <Stat i={3} icon={MessageCircle} label="Chats waiting" value={d.pending_handoffs} note="Bot handed over to you"
              link={linkOptions({ to: "/chats", search: { tab: "needs_reply" } })} />
          </ul>

          <div className="grid gap-4 md:gap-6 lg:grid-cols-[3fr_2fr]">
            <Panel title="Recent orders" link={linkOptions({ to: "/orders" })} i={4}>
              {recent.isError && <div className="p-4"><ErrorState error={recent.error} onRetry={() => recent.refetch()} title="Couldn't load recent orders" /></div>}
              <ul className="divide-y">
                {recent.data?.items.map((o) => (
                  <li key={o.id}>
                    <Link to="/orders/$orderId" params={{ orderId: String(o.id) }}
                      className="flex min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-nav-hover">
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-hero font-display text-ui font-bold" aria-hidden>
                        {o.buyer.name.trim().charAt(0).toUpperCase() || "#"}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-heading">{o.buyer.name} <span className="font-normal text-muted-foreground">#{o.number}</span></span>
                        <span className="block truncate text-caption text-muted-foreground">{itemsSummary(o)} · {ago(o.age_hours)}</span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        <span className="font-display font-bold text-heading">{inr(o.total_paise, true)}</span>
                        <StatusBadge status={o.status} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>

            <Panel title="Your products" link={linkOptions({ to: "/products" })} i={5}>
              {products.isError ? (
                <div className="p-4"><ErrorState error={products.error} onRetry={() => products.refetch()} title="Couldn't load products" /></div>
              ) : products.isPending ? (
                <div className="grid grid-cols-3 gap-2 p-4">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="bg-skel-base aspect-square rounded-card-sm" />)}</div>
              ) : (
                <ul className="grid grid-cols-3 gap-2 p-4">
                  {products.data?.filter((p) => !p.hidden).slice(0, 6).map((p) => (
                    <li key={p.id}>
                      <Link to="/products" aria-label={`${p.code} ${p.name}, ${p.sold_out ? "sold out" : inr(p.price_paise, true)}`} className="group relative block aspect-square overflow-hidden rounded-card-sm border">
                        <ProductPhoto code={p.code} name={p.name} src={p.image_url} className={`zoom-img ${p.sold_out ? "grayscale" : ""}`} />
                        {/* Photo legibility scrim: Nova's --scrim is 10% black, too faint for white text over a light photo. */}
                        <span className="absolute inset-x-0 bottom-0 truncate bg-linear-to-t from-black/70 to-transparent px-2 pb-1.5 pt-5 text-caption font-semibold text-on-hero">
                          {p.sold_out ? "Sold out" : inr(p.price_paise, true)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", hourCycle: "h23" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function Hero({ name, d }: { name?: string; d?: Summary }) {
  const connected = d?.channel.status === "connected";
  return (
    <section className="bg-hero relative isolate overflow-hidden rounded-card p-5 shadow-card md:p-8">
      <span aria-hidden className="bloom -right-16 -top-24 -z-10 size-72 bg-hero-bloom-cool opacity-70" />
      <span aria-hidden className="bloom -bottom-32 -left-10 -z-10 size-64 bg-hero-bloom-warm opacity-50" />
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <p className="text-ui font-semibold text-on-hero">{greeting()}</p>
          <h1 className="mt-1 truncate text-3xl text-on-hero md:text-4xl">{name ?? "Dashboard"}</h1>
          {d && (
            <p className="mt-3 inline-flex items-center gap-2 rounded-pill bg-on-hero/15 px-3 py-1 text-caption font-semibold text-on-hero backdrop-blur">
              <span className={`live-dot size-2 ${connected ? "bg-ok-text" : "bg-warn-text"}`} aria-hidden />
              {connected ? "WhatsApp connected · bot is taking orders" : "WhatsApp not connected"}
            </p>
          )}
        </div>
        <dl className="flex gap-6 md:gap-10">
          <div>
            <dt className="text-caption font-semibold uppercase tracking-eyebrow-wide text-on-hero">Revenue today</dt>
            <dd className="mt-1 font-display text-3xl font-bold whitespace-nowrap text-on-hero md:text-5xl">
              {d ? <CountUp value={d.today.revenue_paise} format={inrStat} /> : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-caption font-semibold uppercase tracking-eyebrow-wide text-on-hero">Orders today</dt>
            <dd className="mt-1 font-display text-3xl font-bold text-on-hero md:text-5xl">{d ? <CountUp value={d.today.orders} /> : "—"}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Counts up from 0 on mount, then glides from the old figure to the new one when the poll changes it. */
function CountUp({ value, format = String }: { value: number; format?: (n: number) => string }) {
  const [shown, setShown] = useState(() => (reduceMotion() ? value : 0));
  const from = useRef(shown);
  useEffect(() => {
    if (reduceMotion()) {
      setShown((from.current = value));
      return;
    }
    const a = from.current;
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 900);
      setShown((from.current = Math.round(a + (value - a) * (1 - (1 - k) ** 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{format(shown)}</>;
}

const inlineLink = "inline-flex min-h-11 min-w-11 items-center justify-center font-semibold text-brand underline md:min-h-0";

function Panel({ title, link, i, children }: { title: string; link: LinkOptions; i: number; children: ReactNode }) {
  return (
    <section className="rise overflow-hidden rounded-card border bg-card shadow-card" style={{ "--i": i } as CSSProperties}>
      <header className="flex items-center justify-between border-b px-4 py-3">
        <h2 className="text-lead">{title}</h2>
        <Link {...link} className="group inline-flex min-h-11 items-center gap-1 text-ui font-semibold text-brand md:min-h-0">
          View all <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </header>
      {children}
    </section>
  );
}

/** A whole-card link, or a plain card when `note` carries its own links. */
function Stat({ i, icon: Icon, label, value, note, link }: { i: number; icon: LucideIcon; label: string; value: number; note: ReactNode; link?: LinkOptions }) {
  const card = (
    <SurfaceCard className={`relative h-full overflow-hidden ${link ? "lift" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <SectionLabel>{label}</SectionLabel>
        <Icon aria-hidden className="size-4 shrink-0 text-brand" />
      </div>
      <p className="mt-1 flex items-center gap-2 font-display text-3xl font-bold tracking-heading text-heading md:text-4xl">
        <CountUp value={value} />
        {value > 0 && <span className="live-dot size-2 bg-brand" aria-hidden />}
      </p>
      <div className="mt-1 text-ui text-muted-foreground">{note}</div>
    </SurfaceCard>
  );
  return (
    <li className="rise" style={{ "--i": i } as CSSProperties}>
      {link ? (
        <Link {...link} className="block h-full rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">{card}</Link>
      ) : card}
    </li>
  );
}

function StatsSkeleton() {
  return (
    <ul role="status" aria-busy="true" aria-label="Loading dashboard" className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
      {Array.from({ length: 4 }, (_, i) => (
        <li key={i} className="rounded-card border bg-card p-4">
          <Skeleton className="h-3 w-20 bg-skel-base" />
          <Skeleton className="mt-3 h-8 w-16 bg-skel-base" />
          <Skeleton className="mt-3 h-3 w-24 bg-skel-base" />
        </li>
      ))}
    </ul>
  );
}
