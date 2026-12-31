import { useState, type CSSProperties, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getRouteApi, Link } from "@tanstack/react-router";
import {
  Button, Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
  Field, FieldDescription, FieldLabel, Input, Skeleton, Stepper, toast, useIsMobile,
} from "@stgai/nova-ui";
import { ArrowLeft, Copy, MapPin, MessageCircle, Phone } from "lucide-react";
import { ApiError, call } from "../lib/api";
import { dateTime, inr, phone, waLink } from "../lib/format";
import { REFUSED, STATUS } from "../lib/status";
import type { Order, OrderStatus, StatusChange } from "../lib/types";
import { BuyerAvatar, EmptyState, ErrorState, ProductPhoto, SectionLabel, StatusBadge, useProductsByCode } from "../components/ui";

const route = getRouteApi("/app/orders/$orderId");

export function OrderDetail() {
  const { orderId } = route.useParams();
  const qc = useQueryClient();
  const byCode = useProductsByCode();
  const key = ["order", orderId];
  const q = useQuery({
    queryKey: key,
    queryFn: () => call<Order>("seller", `/api/orders/${encodeURIComponent(orderId)}`),
    // Poll until the order reaches a final status (§5); stop after an error such as 404.
    refetchInterval: (query) =>
      query.state.status === "error" || query.state.data?.allowed_next.length === 0 ? false : 15_000,
  });

  const move = useMutation({
    mutationFn: (v: { status: OrderStatus; tracking?: string }) =>
      call<StatusChange>("seller", `/api/orders/${encodeURIComponent(orderId)}/status`, { method: "POST", json: v }),
    onSuccess: (r) => {
      toast.success(STATUS[r.status].done);
      // Moves that never message the buyer (§3.1) come back with buyer_notified false and a null reason: no warning.
      if (!r.buyer_notified && (r.not_notified_reason || STATUS[r.status].notifies)) {
        toast.warning("The buyer wasn't told on WhatsApp", {
          description: r.not_notified_reason ? REFUSED[r.not_notified_reason] : "Message them yourself from the chat.",
        });
      }
    },
    onError: (e) => {
      if (e instanceof ApiError && e.status === 409) toast.warning("This order changed. Refreshed.");
      else toast.error(e instanceof Error ? e.message : "Couldn't update the order");
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: key });
      qc.invalidateQueries({ queryKey: ["orders"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const back = (
    <Button nativeButton={false} variant="ghost" size="sm" render={<Link to="/orders" />} className="mb-3 -ml-2 h-11 md:h-7">
      <ArrowLeft aria-hidden /> Orders
    </Button>
  );

  if (q.isPending) return <>{back}<DetailSkeleton /></>;
  if (q.isError) {
    if (q.error instanceof ApiError && (q.error.status === 404 || q.error.status === 422)) {
      return <>{back}<EmptyState title="Order not found">It may belong to another shop, or the link is wrong.</EmptyState></>;
    }
    return <>{back}<ErrorState error={q.error} onRetry={() => q.refetch()} /></>;
  }

  const o = q.data;
  return (
    <>
      {back}
      <header className="bg-hero relative isolate mb-4 overflow-hidden rounded-card p-5 shadow-card md:p-6">
        <span aria-hidden className="bloom -right-16 -top-24 -z-10 size-64 bg-hero-bloom-cool opacity-70" />
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="font-display text-2xl text-on-hero md:text-3xl">Order #{o.number}</h1>
          <span className="rounded-pill bg-card"><StatusBadge status={o.status} /></span>
          <p className="ml-auto font-display text-2xl font-bold text-on-hero md:text-3xl">{inr(o.total_paise)}</p>
          <p className="w-full text-caption text-on-hero">
            Placed {dateTime(o.created_at)}{o.updated_at !== o.created_at && ` · Updated ${dateTime(o.updated_at)}`}
          </p>
        </div>
      </header>

      <Progress o={o} />

      {o.allowed_next.length > 0 && (
        // Mobile: sticky bar above the tab bar. Desktop: inline.
        <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t bg-card p-3 md:static md:mb-4 md:border-0 md:bg-transparent md:p-0">
          <Actions order={o} busy={move.isPending} onMove={(v) => move.mutate(v)} />
        </div>
      )}

      <div className="grid items-start gap-4 md:gap-6 lg:grid-cols-[2fr_1fr]">
        <Section title="Items" i={1}>
          <ul className="divide-y">
            {o.items.map((i, n) => (
              <li key={n} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <span className="size-14 shrink-0 overflow-hidden rounded-card-sm border">
                  <ProductPhoto code={i.code} name={i.name} src={byCode.get(i.code)?.image_url ?? null} compact />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-heading">{i.name}{i.option && <span className="font-normal text-muted-foreground"> · {i.option}</span>}</p>
                  <p className="text-caption text-muted-foreground">{i.code} · {i.quantity} × {inr(i.unit_price_paise)}</p>
                </div>
                <p className="font-display font-bold tabular-nums text-heading">{inr(i.line_total_paise)}</p>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex justify-between border-t pt-3 font-semibold text-heading">
            <span>Total</span>
            <span className="font-display font-bold tabular-nums">{inr(o.total_paise)}</span>
          </div>
        </Section>

        <div className="flex flex-col gap-4 md:gap-6">
          <Section title="Buyer" i={2}>
            <div className="flex items-center gap-3">
              <BuyerAvatar name={o.buyer.name} className="size-11 text-ui" />
              <div className="min-w-0">
                <p className="truncate font-semibold text-heading">{o.buyer.name}</p>
                <p className="text-ui text-muted-foreground">{phone(o.buyer.phone)}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button nativeButton={false} size="sm" variant="outline" className="h-11 md:h-7" render={<Link to="/chats/$contactId" params={{ contactId: String(o.buyer.contact_id) }} />}>
                <MessageCircle aria-hidden /> Open chat
              </Button>
              {o.buyer.phone.startsWith("+") && (
                <>
                  <Button nativeButton={false} size="sm" variant="ghost" className="h-11 md:h-7" render={<a href={`tel:${o.buyer.phone}`} />}><Phone aria-hidden /> Call</Button>
                  <Button nativeButton={false} size="sm" variant="ghost" className="h-11 md:h-7" render={<a href={waLink(o.buyer.phone)} target="_blank" rel="noreferrer" />}>WhatsApp</Button>
                </>
              )}
            </div>
          </Section>

          <Section title="Delivery" i={3}>
            {o.address && <p className="whitespace-pre-line">{o.address}</p>}
            {o.location && (
              <a
                className="inline-flex items-center gap-1 font-semibold text-brand underline"
                href={`https://www.google.com/maps?q=${o.location.lat},${o.location.lng}`}
                target="_blank"
                rel="noreferrer"
              >
                <MapPin aria-hidden className="size-4" /> {o.location.name || o.location.address || "Open location in Maps"}
              </a>
            )}
            {!o.address && !o.location && <p className="text-muted-foreground">No address given</p>}
            {o.tracking && <p className="mt-2"><span className="text-muted-foreground">Tracking: </span><span className="font-semibold text-heading">{o.tracking}</span></p>}
          </Section>

          <Section title="Payment" i={4}>
            <p className="font-semibold text-heading">{o.payment_method === "cod" ? "Cash on delivery" : "UPI"}</p>
            {o.pay_link && (
              <Button
                size="sm"
                variant="outline"
                className="mt-2 h-11 md:h-7"
                onClick={() => navigator.clipboard.writeText(o.pay_link!).then(() => toast.success("Pay link copied"), () => toast.error("Couldn't copy"))}
              >
                <Copy aria-hidden /> Copy pay link
              </Button>
            )}
          </Section>
        </div>
      </div>
      {/* Space for the sticky action bar on mobile. */}
      {o.allowed_next.length > 0 && <div className="h-20 md:hidden" />}
    </>
  );
}

const UPI_PATH: OrderStatus[] = ["awaiting_payment", "payment_claimed", "paid", "shipped", "delivered"];
const COD_PATH: OrderStatus[] = ["confirmed", "shipped", "delivered"];

/** Where the order is on its path. Cancelled orders, or a status off the path, show none. */
function Progress({ o }: { o: Order }) {
  const mobile = useIsMobile();
  const path = o.payment_method === "cod" ? COD_PATH : UPI_PATH;
  const at = path.indexOf(o.status);
  if (at < 0) return null;
  const steps = path.map((s, i) => ({ id: s, label: STATUS[s].label, ...(s === "delivered" && i === at ? { status: "complete" as const } : {}) }));
  return (
    <div className="rise mb-4 rounded-card border bg-card p-4 shadow-card md:mb-6 md:p-5">
      <Stepper steps={steps} active={at} label="Order progress" labelPlacement="below" variant={mobile && path.length > 3 ? "text" : "default"} />
    </div>
  );
}

function Section({ title, i, children }: { title: string; i: number; children: ReactNode }) {
  return (
    <section className="rise flex flex-col rounded-card border bg-card p-4 shadow-card md:p-5" style={{ "--i": i } as CSSProperties} aria-label={title}>
      <div className="mb-2"><SectionLabel as="h2">{title}</SectionLabel></div>
      {children}
    </section>
  );
}

/** Buttons come only from allowed_next (§2.7): forward move primary, other moves outline, cancel destructive with confirm. */
function Actions({ order, busy, onMove }: { order: Order; busy: boolean; onMove: (v: { status: OrderStatus; tracking?: string }) => void }) {
  const [confirm, setConfirm] = useState<OrderStatus | null>(null);
  const [tracking, setTracking] = useState("");
  const moves = order.allowed_next.filter((s) => s !== "cancelled");
  const canCancel = order.allowed_next.includes("cancelled");
  const ask = (s: OrderStatus) => (s === "shipped" || s === "cancelled" ? setConfirm(s) : onMove({ status: s }));
  const btn = "h-11 flex-1 md:h-8 md:flex-none";

  return (
    <div className="flex flex-wrap gap-2">
      {moves.map((s, i) => (
        <Button key={s} className={btn} variant={i === 0 ? "default" : "outline"} disabled={busy} onClick={() => ask(s)}>
          {STATUS[s].action}
        </Button>
      ))}
      {canCancel && (
        <Button className={btn} variant="destructive" disabled={busy} onClick={() => ask("cancelled")}>
          Cancel order
        </Button>
      )}

      <Dialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <DialogContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onMove(confirm === "shipped" ? { status: "shipped", tracking: tracking.trim() || undefined } : { status: confirm! });
              setConfirm(null);
              setTracking("");
            }}
            className="flex flex-col gap-4"
          >
            <DialogHeader>
              <DialogTitle>{confirm === "shipped" ? `Ship order #${order.number}` : `Cancel order #${order.number}?`}</DialogTitle>
              <DialogDescription>
                {confirm === "shipped"
                  ? "The buyer gets a WhatsApp message, with the tracking number if you add one."
                  : "The buyer gets a WhatsApp message that the order is cancelled. This can't be undone."}
              </DialogDescription>
            </DialogHeader>
            {confirm === "shipped" && (
              <Field>
                <FieldLabel optional>Tracking number</FieldLabel>
                <Input value={tracking} onChange={(e) => setTracking(e.target.value)} maxLength={200} placeholder="e.g. DTDC D1234567890" autoFocus className="h-11 md:h-8" />
                <FieldDescription>Courier name and number, up to 200 characters.</FieldDescription>
              </Field>
            )}
            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" className="h-11 md:h-8" />}>{confirm === "shipped" ? "Back" : "Keep order"}</DialogClose>
              <Button type="submit" className="h-11 md:h-8" variant={confirm === "cancelled" ? "destructive" : "default"}>
                {confirm === "shipped" ? "Mark shipped" : "Cancel order"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading order" className="flex flex-col gap-4">
      <Skeleton className="bg-skel-base h-9 w-64" />
      <Skeleton className="bg-skel-base h-8 w-48" />
      <div className="grid items-start gap-8 lg:grid-cols-[2fr_1fr]">
        <Skeleton className="bg-skel-base h-48 rounded-card" />
        <div className="flex flex-col gap-4">
          <Skeleton className="bg-skel-base h-28 rounded-card" />
          <Skeleton className="bg-skel-base h-24 rounded-card" />
          <Skeleton className="bg-skel-base h-20 rounded-card" />
        </div>
      </div>
    </div>
  );
}
