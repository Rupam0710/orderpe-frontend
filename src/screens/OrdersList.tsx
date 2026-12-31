import { useState, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { getRouteApi, Link, useNavigate } from "@tanstack/react-router";
import { Button, Pagination, Sheet, SheetContent, SheetHeader, SheetTitle, Skeleton, toast, useIsMobile } from "@stgai/nova-ui";
import { Check, ChevronDown, Download } from "lucide-react";
import { callList, download } from "../lib/api";
import { ago, inr, phone } from "../lib/format";
import { STATUS } from "../lib/status";
import type { Order, OrderStatus } from "../lib/types";
import { BuyerAvatar, EmptyState, ErrorState, ItemThumbs, PageHeader, StatusBadge } from "../components/ui";

const route = getRouteApi("/app/orders");
const PAGE = 25;

// "Payment to verify" first: it needs action (§8).
const FILTERS: (OrderStatus | undefined)[] = [
  undefined, "payment_claimed", "awaiting_payment", "confirmed", "paid", "shipped", "delivered", "cancelled",
];

export const itemsSummary = (o: Order) =>
  o.items.map((i) => `${i.name}${i.option ? ` (${i.option})` : ""} ×${i.quantity}`).join(", ");

export function OrdersList() {
  const { status, page = 1 } = route.useSearch();
  const navigate = useNavigate({ from: "/orders" });
  const mobile = useIsMobile();
  const [mobilePages, setMobilePages] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  // Desktop pages by offset; mobile grows one list ("Load more").
  // shortcut: mobile stops at the 200-row server cap (8 loads); switch to useInfiniteQuery if sellers need more.
  const limit = mobile ? Math.min(PAGE * mobilePages, 200) : PAGE;
  const offset = mobile ? 0 : (page - 1) * PAGE;
  const q = useQuery({
    queryKey: ["orders", { status, limit, offset }],
    queryFn: () => callList<Order>("seller", "/api/orders", { query: { status, limit, offset } }),
    // Keep rows on screen while paging, but not across a filter change (old rows would look like the new filter's).
    placeholderData: (prev, prevQuery) => ((prevQuery?.queryKey[1] as { status?: string })?.status === status ? prev : undefined),
    refetchInterval: 30_000,
  });

  const setFilter = (s: OrderStatus | undefined) => {
    setMobilePages(1);
    navigate({ search: { status: s, page: undefined } });
  };

  async function exportCsv() {
    setExporting(true);
    try {
      const { truncated } = await download("seller", "/api/orders/export.csv", { query: { status } });
      if (truncated) toast.warning("Only the newest 10,000 orders were exported.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed");
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Orders"
        actions={!mobile && (
          <Button variant="outline" onClick={exportCsv} loading={exporting}>
            <Download aria-hidden /> Export CSV
          </Button>
        )}
      >
        {q.data && (
          <p className="flex items-center gap-2 text-ui text-muted-foreground">
            <span className="live-dot size-2 bg-ok-text" aria-hidden />
            {status ? `${STATUS[status].label}: ${q.data.total}` : `${q.data.total} ${q.data.total === 1 ? "order" : "orders"}`} · updates every 30 s
          </p>
        )}
      </PageHeader>

      {mobile ? (
        <>
          <Button variant="outline" className="mb-4 h-11 w-full justify-between" onClick={() => setSheetOpen(true)}>
            <span><span className="text-muted-foreground">Status: </span>{status ? STATUS[status].label : "All"}</span>
            <ChevronDown aria-hidden />
          </Button>
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetContent side="bottom" className="rounded-t-card pb-[env(safe-area-inset-bottom)]">
              <SheetHeader><SheetTitle>Filter by status</SheetTitle></SheetHeader>
              <ul className="flex flex-col px-2 pb-2">
                {FILTERS.map((s) => (
                  <li key={s ?? "all"}>
                    <button
                      type="button"
                      aria-pressed={status === s}
                      onClick={() => { setFilter(s); setSheetOpen(false); }}
                      className="flex min-h-11 w-full items-center justify-between rounded-control px-3 text-heading hover:bg-nav-hover aria-pressed:font-semibold aria-pressed:text-brand"
                    >
                      {s ? STATUS[s].label : "All orders"}
                      {status === s && <Check aria-hidden className="size-5" />}
                    </button>
                  </li>
                ))}
              </ul>
            </SheetContent>
          </Sheet>
        </>
      ) : (
        <div role="group" aria-label="Filter by status" className="mb-4 flex flex-wrap gap-2">
          {FILTERS.map((s) => (
            <Button
              key={s ?? "all"}
              size="sm"
              variant={status === s ? "default" : "outline"}
              aria-pressed={status === s}
              onClick={() => setFilter(s)}
              className="rounded-pill"
            >
              {s ? STATUS[s].label : "All"}
            </Button>
          ))}
        </div>
      )}

      {q.isPending ? (
        <ListSkeleton mobile={mobile} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : q.data.items.length === 0 ? (
        <EmptyState title={status ? STATUS[status].empty : "No orders yet"}>
          {!status && <>Share a product's order link on Instagram. <Link to="/products" className="font-semibold text-brand underline">Go to Products</Link></>}
        </EmptyState>
      ) : mobile ? (
        <>
          <ul className="flex flex-col gap-3">
            {q.data.items.map((o, i) => <OrderCard key={o.id} o={o} i={i} />)}
          </ul>
          {q.data.items.length < Math.min(q.data.total, 200) && (
            <Button variant="outline" className="mt-4 h-11 w-full" loading={q.isFetching} onClick={() => setMobilePages((n) => n + 1)}>
              Load more ({q.data.total - q.data.items.length} left)
            </Button>
          )}
        </>
      ) : (
        <>
          <OrdersTable orders={q.data.items} />
          <Pagination
            className="mt-4"
            page={page}
            pageSize={PAGE}
            total={q.data.total}
            itemLabel="orders"
            onPageChange={(p) => navigate({ search: (s) => ({ ...s, page: p > 1 ? p : undefined }) })}
          />
        </>
      )}
    </>
  );
}

function OrderCard({ o, i }: { o: Order; i: number }) {
  return (
    <li className="rise" style={{ "--i": Math.min(i, 10) } as CSSProperties}>
      <Link to="/orders/$orderId" params={{ orderId: String(o.id) }} className="lift block rounded-card border bg-card p-4 shadow-card active:bg-nav-hover">
        <div className="flex items-center gap-3">
          <BuyerAvatar name={o.buyer.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-heading">{o.buyer.name} <span className="font-normal text-muted-foreground">#{o.number}</span></p>
            <p className="text-caption text-muted-foreground">{ago(o.age_hours)} · {o.payment_method === "cod" ? "COD" : "UPI"}</p>
          </div>
          <StatusBadge status={o.status} />
        </div>
        <div className="mt-3 flex items-center gap-3 border-t pt-3">
          <ItemThumbs items={o.items} />
          <p className="min-w-0 flex-1 truncate text-caption text-muted-foreground">{itemsSummary(o)}</p>
          <p className="font-display text-lead font-bold text-heading">{inr(o.total_paise, true)}</p>
        </div>
      </Link>
    </li>
  );
}

function OrdersTable({ orders }: { orders: Order[] }) {
  const navigate = useNavigate();
  const th = "px-3 py-2 text-left text-caption font-semibold text-section-label";
  return (
    <div className="overflow-x-auto rounded-card border bg-card shadow-card">
      <table className="w-full text-ui">
        <thead className="bg-th">
          <tr>
            <th scope="col" className={th}>Order</th>
            <th scope="col" className={th}>Buyer</th>
            <th scope="col" className={th}>Items</th>
            <th scope="col" className={`${th} text-right`}>Total</th>
            <th scope="col" className={th}>Method</th>
            <th scope="col" className={th}>Status</th>
            <th scope="col" className={th}>Age</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o, i) => (
            <tr
              key={o.id}
              onClick={() => navigate({ to: "/orders/$orderId", params: { orderId: String(o.id) } })}
              className="rise cursor-pointer border-t transition-colors hover:bg-nav-hover"
              style={{ "--i": Math.min(i, 12) } as CSSProperties}
            >
              <td className="px-3 py-3">
                {/* The link is the keyboard path; the row click is a mouse convenience. */}
                <Link to="/orders/$orderId" params={{ orderId: String(o.id) }} className="font-display font-bold text-heading hover:text-brand">
                  #{o.number}
                </Link>
              </td>
              <td className="px-3 py-3">
                <div className="flex items-center gap-3">
                  <BuyerAvatar name={o.buyer.name} className="size-9 text-ui" />
                  <div className="min-w-0">
                    <p className="font-semibold text-heading">{o.buyer.name}</p>
                    <p className="text-caption text-muted-foreground">{phone(o.buyer.phone)}</p>
                  </div>
                </div>
              </td>
              <td className="px-3 py-3">
                <div className="flex max-w-xs items-center gap-3">
                  <ItemThumbs items={o.items} size="size-9" />
                  <span className="truncate" title={itemsSummary(o)}>{itemsSummary(o)}</span>
                </div>
              </td>
              <td className="px-3 py-3 text-right font-display font-bold tabular-nums text-heading">{inr(o.total_paise, true)}</td>
              <td className="px-3 py-3 uppercase">{o.payment_method}</td>
              <td className="px-3 py-3"><StatusBadge status={o.status} /></td>
              <td className="px-3 py-3 whitespace-nowrap text-muted-foreground">{ago(o.age_hours)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ListSkeleton({ mobile }: { mobile: boolean }) {
  const rows = Array.from({ length: 6 }, (_, i) => i);
  return (
    <div role="status" aria-busy="true" aria-label="Loading orders">
      {mobile ? (
        <div className="flex flex-col gap-3">
          {rows.map((i) => <Skeleton key={i} className="bg-skel-base h-32 rounded-card" />)}
        </div>
      ) : (
        <div className="rounded-card border bg-card p-3">
          <Skeleton className="bg-skel-base mb-3 h-6" />
          {rows.map((i) => <Skeleton key={i} className="bg-skel-base mb-2 h-14" />)}
        </div>
      )}
    </div>
  );
}
