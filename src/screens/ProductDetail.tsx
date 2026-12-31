import { useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getRouteApi, Link } from "@tanstack/react-router";
import { Badge, Button, Dialog, DialogContent, DialogTitle, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger, toast } from "@stgai/nova-ui";
import { BadgeCheck, Copy, HandCoins, Pencil, Truck, ZoomIn, type LucideIcon } from "lucide-react";
import { ApiError, call } from "../lib/api";
import { inr } from "../lib/format";
import type { Product } from "../lib/types";
import { EmptyState, ErrorState, ProductPhoto, SectionLabel } from "../components/ui";
import { ProductSheet, SoldOutSwitch, copyLink } from "./Products";

// Same three promises on every product page.
const PERKS: { icon: LucideIcon; label: string }[] = [
  { icon: BadgeCheck, label: "Authentic Artisan Craft" },
  { icon: Truck, label: "Free Shipping" },
  { icon: HandCoins, label: "COD Available" },
];

// Shop-wide policy text, the same on every product page.
const B = ({ children }: { children: ReactNode }) => <strong className="font-semibold text-heading">{children}</strong>;
const POLICIES: { value: string; label: string; body: ReactNode }[] = [
  {
    value: "care",
    label: "Wash & Care",
    body: (
      <ul className="list-[square] space-y-2 pl-5 marker:text-heading">
        <li>Hand wash with mild detergent in cold water.</li>
        <li>Dry in shade to preserve colour and fabric quality.</li>
      </ul>
    ),
  },
  {
    value: "shipping",
    label: "Shipping Policy",
    body: (
      <>
        <h3 className="mb-4 text-ui font-semibold text-heading">Shipping Policy</h3>
        <ul className="list-[square] space-y-2 pl-5 marker:text-heading">
          <li><B>Fast Dispatch:</B> Orders are dispatched within <B>1–3 business days</B>.</li>
          <li><B>Free Shipping:</B> Enjoy <B>FREE shipping</B> across all serviceable pin codes in India.</li>
          <li><B>Delivery:</B> Most orders are delivered within <B>3–5 business days</B>, though remote locations or unforeseen circumstances may cause slight delays.</li>
          <li><B>Secure Payments:</B> We accept <B>COD, UPI, Credit/Debit Cards, Net Banking, and Mobile Wallets</B>.</li>
        </ul>
      </>
    ),
  },
  {
    value: "returns",
    label: "Return Policy",
    body: (
      <div className="space-y-4">
        <p>Once you have created a return request and we have approved, you can either self-ship or opt for our return pick-up service.</p>
        <p>If you self-ship, the entire order amount will be refunded to your source account of payment.</p>
        <p>If you opt for our return pick-up service, the amount will be refunded after adjusting the shipping cost of <B>₹200</B> to your source of payment.</p>
        <p>For order payments made in COD, the transfer will be made to your bank account after adjusting the shipping cost of <B>₹200</B>.</p>
        <p>If the reason for return is delivery of a wrong/damaged product or any other error on our side, the entire order amount (that is inclusive of shipping cost) will be refunded to your source/bank account.</p>
        <p>If during quality check, the returned product is found to be used, washed, altered, or damaged, the product will be shipped back to the customer and <B>no refund</B> will be initiated. Furthermore, the customer will be blacklisted for future purchases.</p>
      </div>
    ),
  },
];

const route = getRouteApi("/app/products/$productId");

export function ProductDetail() {
  const { productId } = route.useParams();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Product | null>(null);
  const [zoom, setZoom] = useState<number | null>(null);
  const [switched, setSwitched] = useState(false);
  const q = useQuery({
    queryKey: ["product", productId],
    queryFn: () => call<Product>("seller", `/api/products/${encodeURIComponent(productId)}`),
  });

  const soldOut = useMutation({
    mutationFn: (v: { id: number; sold_out: boolean }) =>
      call<Product>("seller", `/api/products/${v.id}/sold-out`, { method: "PATCH", json: { sold_out: v.sold_out } }),
    onSuccess: (p) => toast.success(p.sold_out ? `${p.code} marked sold out` : `${p.code} is back in stock`),
    onError: (e) => toast.error(e.message),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["product"] });
      qc.invalidateQueries({ queryKey: ["products"] });
    },
  });

  const crumb = (name?: string) => (
    <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-caption text-muted-foreground">
      <Link to="/products" className="inline-flex min-h-11 items-center underline-offset-4 hover:text-heading hover:underline md:min-h-0">Products</Link>
      {name && <><span aria-hidden>/</span><span className="truncate text-heading">{name}</span></>}
    </nav>
  );
  const back = crumb();

  if (q.isPending) {
    return (
      <>
        {back}
        <div role="status" aria-busy="true" aria-label="Loading product" className="grid gap-6 md:grid-cols-2">
          <Skeleton className="bg-skel-base aspect-4/5 rounded-card" />
          <div className="flex flex-col gap-3"><Skeleton className="bg-skel-base h-8 w-2/3" /><Skeleton className="bg-skel-base h-8 w-1/3" /><Skeleton className="bg-skel-base h-24" /></div>
        </div>
      </>
    );
  }
  if (q.isError) {
    if (q.error instanceof ApiError && (q.error.status === 404 || q.error.status === 422)) {
      return <>{back}<EmptyState title="Product not found">It may have been deleted, or the link is wrong.</EmptyState></>;
    }
    return <>{back}<ErrorState error={q.error} onRetry={() => q.refetch()} /></>;
  }

  const p = q.data;
  const photos = p.images.length ? p.images : [null];
  return (
    <>
      {crumb(p.name)}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,22rem)] lg:gap-8">
        {/* Phones swipe through the photos; from 768 px they sit in a two-column grid, as on a shop page. */}
        <ul aria-label="Photos" className="-mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 md:mx-0 md:grid md:grid-cols-2 md:gap-3 md:overflow-visible md:px-0">
          {photos.map((src, i) => (
            <li key={src ?? "none"} className={`w-[85%] shrink-0 snap-center self-start md:w-auto ${photos.length === 1 ? "md:col-span-2" : ""}`}>
              <button type="button" disabled={!src} onClick={() => setZoom(i)} aria-label={`View photo ${i + 1} of ${photos.length} larger`}
                className={`group relative block w-full overflow-hidden rounded-card border bg-muted disabled:cursor-default focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring`}>
                <ProductPhoto code={p.code} name={p.name} src={src} natural className={`zoom-img ${p.sold_out ? "grayscale" : ""}`} />
                {i === 0 && src && <span aria-hidden className="absolute right-2 top-2 grid size-8 place-items-center rounded-control bg-card/90 backdrop-blur"><ZoomIn className="size-4" /></span>}
              </button>
            </li>
          ))}
        </ul>

        <div className="flex min-w-0 flex-col gap-5 lg:sticky lg:top-[calc(var(--shell-top)+1rem)] lg:self-start">
          <div>
            <h1 className="text-2xl md:text-3xl">{p.name}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <p className="font-display text-2xl font-bold text-heading">{inr(p.price_paise, true)}</p>
              {p.sold_out && <Badge variant="destructive">Sold out</Badge>}
              {p.hidden && <Badge variant="neutral">Hidden</Badge>}
            </div>
          </div>

          <dl className="border-y py-3 text-ui">
            <div className="flex gap-2"><dt className="font-semibold text-heading">Code</dt><dd className="text-muted-foreground">{p.code}</dd></div>
          </dl>

          {p.options.length > 0 && (
            <section>
              <SectionLabel as="h2">Sizes and options</SectionLabel>
              <ul aria-label="Sizes and options" className="mt-2 flex flex-wrap gap-2">
                {p.options.map((o) => (
                  <li key={o} className="inline-flex h-9 min-w-11 items-center justify-center rounded-control border border-chip-border bg-chip-bg px-3 text-ui text-chip-text">{o}</li>
                ))}
              </ul>
            </section>
          )}

          <div className="flex flex-col gap-2">
            {p.order_link ? (
              <Button size="lg" className="h-12 w-full" onClick={() => copyLink(p)}><Copy aria-hidden /> Copy order link</Button>
            ) : (
              <p className="text-ui text-muted-foreground">Connect WhatsApp to get this product's order link.</p>
            )}
            <Button variant="outline" className="h-11 w-full md:h-10" onClick={() => setEditing(p)}><Pencil aria-hidden /> Edit product</Button>
          </div>

          <section className="border-t pt-4">
            <SectionLabel as="h2">Availability</SectionLabel>
            <SoldOutSwitch p={p} onToggle={() => soldOut.mutate({ id: p.id, sold_out: !p.sold_out })}>
              <span className="text-ui text-heading">Sold out</span>
            </SoldOutSwitch>
            <p className="text-caption text-muted-foreground">Buyers see it listed as SOLD OUT and can't order it.{p.hidden && " It is also hidden, so the bot doesn't offer it."}</p>
          </section>

          <div className="flex items-start gap-3">
            <Truck aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
            <div>
              <p className="text-ui text-heading">Usually ships within 2-3 days</p>
              <p className="text-caption italic text-muted-foreground">(Free shipping on orders above ₹1,500)</p>
            </div>
          </div>

          <ul className="grid grid-cols-3 divide-x border-y py-4">
            {PERKS.map(({ icon: Icon, label }) => (
              <li key={label} className="flex flex-col items-center gap-2 px-2 text-center">
                <span aria-hidden className="grid size-11 place-items-center rounded-pill bg-chip-bg text-chip-text"><Icon className="size-5" /></span>
                <span className="text-ui text-heading">{label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* flex-col and the underline position are set here: Nova keys them on a data-horizontal attribute Base UI doesn't set. */}
      <Tabs defaultValue="description" onValueChange={() => setSwitched(true)} className="mt-10 flex-col gap-0 overflow-hidden rounded-card bg-muted">
        {/* Labels spread across the band; on phones they scroll sideways instead of squeezing. */}
        <TabsList variant="line" aria-label="Product information" className="h-auto! w-full justify-start gap-6 overflow-x-auto border-b px-5 py-3 md:justify-between md:px-10">
          {[{ value: "description", label: "Description" }, ...POLICIES].map((t) => (
            <TabsTrigger key={t.value} value={t.value}
              className="h-11 flex-none px-1 text-body font-normal text-muted-foreground after:inset-x-0 after:bottom-1.5 after:h-px hover:text-heading hover:after:opacity-30 data-active:text-heading">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className={`tab-stack overflow-hidden px-5 py-6 text-ui leading-relaxed text-heading md:px-10 md:py-8 ${switched ? "is-switched" : ""}`}>
          <TabsContent value="description" keepMounted className="text-ui">
            <p className="max-w-3xl whitespace-pre-line">{p.description || "No description yet."}</p>
          </TabsContent>
          {POLICIES.map((t) => <TabsContent key={t.value} value={t.value} keepMounted className="max-w-4xl text-ui">{t.body}</TabsContent>)}
        </div>
      </Tabs>

      <Dialog open={zoom !== null} onOpenChange={(o) => !o && setZoom(null)}>
        <DialogContent className="p-2 sm:max-w-2xl">
          <DialogTitle className="sr-only">{p.name}, photo {(zoom ?? 0) + 1} of {photos.length}</DialogTitle>
          {zoom !== null && photos[zoom] && <img src={photos[zoom]} alt={`${p.name}, photo ${zoom + 1}`} className="max-h-[85dvh] w-full rounded-card-sm object-contain" />}
        </DialogContent>
      </Dialog>

      <ProductSheet editing={editing} onClose={() => setEditing(null)} />
    </>
  );
}
