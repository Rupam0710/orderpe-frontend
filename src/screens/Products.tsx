import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Badge, Button, Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Field,
  FieldDescription, FieldError, FieldLabel, Input, SegmentedControl, Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle,
  Skeleton, toast, useIsMobile,
} from "@stgai/nova-ui";
import { Link } from "@tanstack/react-router";
import { Copy, ImagePlus, Plus, X } from "lucide-react";
import { ApiError, call } from "../lib/api";
import { inr } from "../lib/format";
import { IMAGE_TYPES, MAX_MORE, downsize, rupeeInput } from "../lib/products";
import type { Product, ProductIn } from "../lib/types";
import { EmptyState, ErrorState, PageHeader, ProductPhoto } from "../components/ui";

const KEY = ["products"];

// Client-side filter (§8 Products).
const FILTERS = [
  { key: "all", label: "All", test: () => true, empty: "" },
  { key: "visible", label: "Visible", test: (p: Product) => !p.hidden, empty: "Every product is hidden" },
  { key: "hidden", label: "Hidden", test: (p: Product) => p.hidden, empty: "No hidden products" },
  { key: "sold_out", label: "Sold out", test: (p: Product) => p.sold_out, empty: "Nothing is sold out" },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

export const copyLink = (p: Product) =>
  navigator.clipboard.writeText(p.order_link!).then(() => toast.success(`Order link for ${p.code} copied`), () => toast.error("Couldn't copy"));

export function Products() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<FilterKey>("all");
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const q = useQuery({ queryKey: KEY, queryFn: () => call<Product[]>("seller", "/api/products") });

  const soldOut = useMutation({
    mutationFn: (v: { id: number; sold_out: boolean }) =>
      call<Product>("seller", `/api/products/${v.id}/sold-out`, { method: "PATCH", json: { sold_out: v.sold_out } }),
    // Optimistic (§8): flip at once, roll back if the server refuses.
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: KEY });
      const prev = qc.getQueryData<Product[]>(KEY);
      qc.setQueryData<Product[]>(KEY, (l) => l?.map((p) => (p.id === v.id ? { ...p, sold_out: v.sold_out } : p)));
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(KEY, ctx?.prev);
      toast.error(e.message);
    },
    onSuccess: (p) => toast.success(p.sold_out ? `${p.code} marked sold out` : `${p.code} is back in stock`),
    onSettled: () => { qc.invalidateQueries({ queryKey: KEY }); qc.invalidateQueries({ queryKey: ["product"] }); },
  });
  const toggle = (p: Product) => soldOut.mutate({ id: p.id, sold_out: !p.sold_out });

  const f = FILTERS.find((x) => x.key === filter)!;
  const rows = q.data?.filter(f.test) ?? [];
  const add = (
    <Button className="h-11 md:h-8" onClick={() => setEditing("new")}><Plus aria-hidden /> Add product</Button>
  );

  return (
    <>
      <PageHeader title="Products" actions={q.data?.length ? add : undefined}>
        {!!q.data?.length && <p className="text-ui text-muted-foreground">{q.data.length} in your catalogue · {q.data.filter((p) => p.sold_out).length} sold out</p>}
      </PageHeader>

      {q.isPending ? (
        <div role="status" aria-busy="true" aria-label="Loading products" className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="bg-skel-base aspect-4/5 rounded-card" />)}
        </div>
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : q.data.length === 0 ? (
        <EmptyState title="Add your first product">
          <p>Buyers order by sending its code.</p>
          <div className="mt-4">{add}</div>
        </EmptyState>
      ) : (
        <>
          <div className="mb-4 overflow-x-auto">
            <SegmentedControl label="Show products" options={FILTERS} value={filter} onChange={setFilter} />
          </div>
          {rows.length === 0 ? (
            <EmptyState title={f.empty} />
          ) : (
            <ProductGrid rows={rows} onToggle={toggle} />
          )}
        </>
      )}

      <ProductSheet editing={editing} onClose={() => setEditing(null)} />
    </>
  );
}

/** The add/edit form in a sheet: a side panel on desktop, full screen on phones. */
export function ProductSheet({ editing, onClose }: { editing: Product | "new" | null; onClose: () => void }) {
  const mobile = useIsMobile();
  return (
    <Sheet open={editing !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side={mobile ? "bottom" : "right"} className={mobile ? "data-[side=bottom]:h-dvh pb-[env(safe-area-inset-bottom)]" : "data-[side=right]:sm:max-w-md"}>
        {editing !== null && (
          <ProductForm key={editing === "new" ? "new" : editing.id} product={editing === "new" ? undefined : editing} onDone={onClose} />
        )}
      </SheetContent>
    </Sheet>
  );
}

/** Native checkbox as a switch: there is no Nova switch. */
export function SoldOutSwitch({ p, onToggle, children }: { p: Product; onToggle: () => void; children?: ReactNode }) {
  return (
    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 md:min-h-8" onClick={(e) => e.stopPropagation()}>
      <input type="checkbox" role="switch" checked={p.sold_out} onChange={onToggle} aria-label={children ? undefined : `${p.code} sold out`} className="size-5 accent-brand" />
      {children}
    </label>
  );
}

function CopyLinkButton({ p }: { p: Product }) {
  if (!p.order_link) return <span className="text-caption text-muted-foreground" title="Connect WhatsApp to get order links">No link yet</span>;
  return (
    <Button size="sm" variant="outline" className="h-11 max-md:w-full md:h-7" onClick={(e) => { e.stopPropagation(); copyLink(p); }}>
      <Copy aria-hidden /> Order link
    </Button>
  );
}

function ProductGrid({ rows, onToggle }: { rows: Product[]; onToggle: (p: Product) => void }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4">
      {rows.map((p, i) => (
        <li key={p.id} className="rise" style={{ "--i": Math.min(i, 12) } as CSSProperties}>
          <article className="group lift flex h-full flex-col overflow-hidden rounded-card border bg-card shadow-card">
            <Link to="/products/$productId" params={{ productId: String(p.id) }} className="block w-full flex-1 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring" aria-label={`${p.code} ${p.name}`}>
              <div className="relative aspect-4/5 overflow-hidden bg-muted">
                <ProductPhoto code={p.code} name={p.name} src={p.image_url} className={`zoom-img ${p.sold_out ? "grayscale" : ""}`} />
                {p.image_url && (
                  <span className="absolute left-2 top-2 rounded-pill bg-card/90 px-2 py-0.5 font-display text-caption font-bold text-heading backdrop-blur">{p.code}</span>
                )}
                {(p.hidden || p.sold_out) && (
                  <span className="absolute right-2 top-2 flex flex-col items-end gap-1">
                    {p.sold_out && <span className="rounded-pill bg-card"><Badge variant="destructive">Sold out</Badge></span>}
                    {p.hidden && <span className="rounded-pill bg-card"><Badge variant="neutral">Hidden</Badge></span>}
                  </span>
                )}
                <span className="absolute bottom-2 left-2 rounded-pill bg-card/90 px-2.5 py-1 font-display text-ui font-bold text-heading shadow-card backdrop-blur">
                  {inr(p.price_paise, true)}
                </span>
              </div>
              <div className="px-3 pb-2 pt-3">
                <p className="truncate font-semibold text-heading">{p.name}</p>
                <p className="truncate text-caption text-muted-foreground">{p.options.join(" · ") || "No options"}</p>
              </div>
            </Link>
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t px-3 py-2">
              <SoldOutSwitch p={p} onToggle={() => onToggle(p)}><span className="text-ui text-heading">Sold out</span></SoldOutSwitch>
              <CopyLinkButton p={p} />
            </div>
          </article>
        </li>
      ))}
    </ul>
  );
}

/** Fields with an inline error slot; any other error is a toast. */
const FIELDS = ["code", "price", "name", "description", "options", "image", "image_url", "images"];

const EMPTY: ProductIn = { code: "", name: "", price: "", description: "", image_url: null, options: [], hidden: false, sold_out: false };

function ProductForm({ product, onDone }: { product?: Product; onDone: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState<ProductIn>(() =>
    product
      ? { code: product.code, name: product.name, price: rupeeInput(product.price_paise), description: product.description ?? "",
          image_url: product.image_url, options: product.options, hidden: product.hidden, sold_out: product.sold_out }
      : EMPTY,
  );
  const set = <K extends keyof ProductIn>(k: K, v: ProductIn[K]) => setF((s) => ({ ...s, [k]: v }));
  // After a create, later saves are edits of it (e.g. retrying a failed photo upload).
  const [saved, setSaved] = useState(product);
  const [pendingOption, setPendingOption] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [linkMode, setLinkMode] = useState(false);
  // Saved extra photos (removed at once) and picked ones waiting for Save.
  const [extras, setExtras] = useState(() => (product ? product.images.filter((u) => u !== product.image_url) : []));
  const [queue, setQueue] = useState<{ file: File; url: string }[]>([]);
  const queueRef = useRef(queue);
  queueRef.current = queue;
  const room = MAX_MORE - extras.length - queue.length;
  const [error, setError] = useState<ApiError | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => () => queueRef.current.forEach((q) => URL.revokeObjectURL(q.url)), []);

  // An option's own error comes back on loc [..., "options", <index>].
  const fieldErr = (name: string) =>
    error?.field && (error.field === name || (name === "options" && /^\d+$/.test(error.field))) ? error.message : undefined;

  function pick(file: File | undefined) {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) return setError(new ApiError(415, "Use a JPEG, PNG, WebP or AVIF photo", "image"));
    setError(null);
    setFile(file);
    setPreview(URL.createObjectURL(file));
  }
  function pickMore(files: FileList | null) {
    const all = [...(files ?? [])];
    const valid = all.filter((f) => IMAGE_TYPES.includes(f.type));
    const ok = valid.slice(0, room);
    setError(
      valid.length < all.length ? new ApiError(415, "Use JPEG, PNG, WebP or AVIF photos", "images")
        : valid.length > ok.length ? new ApiError(422, `Up to ${MAX_MORE} more photos`, "images") : null,
    );
    setQueue((q) => [...q, ...ok.map((file) => ({ file, url: URL.createObjectURL(file) }))]);
  }
  function unqueue(item: { file: File; url: string }) {
    URL.revokeObjectURL(item.url);
    setQueue((q) => q.filter((x) => x !== item));
  }
  const removeExtra = useMutation({
    mutationFn: (url: string) => call<Product>("seller", `/api/products/${saved!.id}/images/${url.slice(url.lastIndexOf("/") + 1)}`, { method: "DELETE" }),
    onSuccess: (p) => { setExtras(p.images.filter((u) => u !== p.image_url)); qc.invalidateQueries({ queryKey: KEY }); qc.invalidateQueries({ queryKey: ["product"] }); },
    onError: (e) => toast.error(e.message),
  });
  function removeImage() {
    setFile(null);
    setPreview(null);
    set("image_url", null);
  }

  const save = useMutation({
    mutationFn: async () => {
      const extra = pendingOption.trim();
      const body: ProductIn = {
        ...f,
        code: f.code.trim(),
        description: f.description?.trim() || null,
        image_url: f.image_url?.trim() || null,
        options: extra && !f.options.includes(extra) ? [...f.options, extra] : f.options,
      };
      let p = saved
        ? await call<Product>("seller", `/api/products/${saved.id}`, { method: "PUT", json: body })
        : await call<Product>("seller", "/api/products", { method: "POST", json: body });
      setSaved(p);
      // Uploads need an id, so they go after the save (§8).
      if (file) {
        try {
          const blob = await downsize(file);
          p = await call<Product>("seller", `/api/products/${p.id}/image`, { method: "PUT", body: blob, headers: { "Content-Type": blob.type } });
        } catch (e) {
          const msg = e instanceof ApiError && e.status === 415 ? "Use a JPEG, PNG, WebP or AVIF photo" : e instanceof Error ? e.message : "Upload failed";
          throw new ApiError(e instanceof ApiError ? e.status : 0, `Product saved, but the photo didn't upload. ${msg}`, "image");
        }
      }
      for (const item of queue) {
        try {
          const blob = await downsize(item.file);
          p = await call<Product>("seller", `/api/products/${p.id}/images`, { method: "POST", body: blob, headers: { "Content-Type": blob.type } });
          unqueue(item);
        } catch (e) {
          const msg = e instanceof Error ? e.message : "Upload failed";
          throw new ApiError(e instanceof ApiError ? e.status : 0, `Product saved, but a photo didn't upload. ${msg}`, "images");
        }
      }
      return p;
    },
    onSuccess: (p) => {
      toast.success(product ? `${p.code} saved` : `${p.code} added`);
      onDone();
    },
    onError: (e) => {
      const inline = e instanceof ApiError && e.field && (FIELDS.includes(e.field) || /^\d+$/.test(e.field));
      if (inline) setError(e);
      else toast.error(e.message);
    },
    onSettled: () => { qc.invalidateQueries({ queryKey: KEY }); qc.invalidateQueries({ queryKey: ["product"] }); },
  });

  const del = useMutation({
    mutationFn: () => call("seller", `/api/products/${saved!.id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success(`${saved!.code} deleted`);
      qc.invalidateQueries({ queryKey: KEY });
      qc.invalidateQueries({ queryKey: ["product"] });
      onDone();
    },
    onError: (e) => toast.error(e.message),
  });

  const shownImage = preview ?? (linkMode ? null : f.image_url);
  const addOption = () => {
    const t = pendingOption.trim();
    if (t && !f.options.includes(t) && f.options.length < 20) set("options", [...f.options, t]);
    setPendingOption("");
  };

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); setError(null); save.mutate(); }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <SheetHeader>
        <SheetTitle>{saved ? `Edit ${saved.code}` : "Add product"}</SheetTitle>
      </SheetHeader>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4">
        <div className="grid grid-cols-[7rem_1fr] gap-3">
          <Field invalid={!!fieldErr("code")}>
            <FieldLabel>Code</FieldLabel>
            <Input value={f.code} onChange={(e) => set("code", e.target.value)} required maxLength={20} pattern="\s*[A-Za-z0-9]{1,20}\s*" title="Letters and digits, up to 20" autoCapitalize="characters" autoFocus={!product} className="h-11 md:h-8" />
            {fieldErr("code") && <FieldError match>{fieldErr("code")}</FieldError>}
          </Field>
          <Field invalid={!!fieldErr("price")}>
            <FieldLabel>Price (₹)</FieldLabel>
            <Input value={f.price} onChange={(e) => set("price", e.target.value)} required inputMode="decimal" pattern="\d{1,7}(\.\d{1,2})?" title="Rupees, e.g. 799 or 349.50" className="h-11 md:h-8" />
            {fieldErr("price") && <FieldError match>{fieldErr("price")}</FieldError>}
          </Field>
        </div>
        <p className="-mt-2 text-caption text-muted-foreground">Buyers send the code to order. Letters and digits, up to 20.</p>

        <Field invalid={!!fieldErr("name")}>
          <FieldLabel>Name</FieldLabel>
          <Input value={f.name} onChange={(e) => set("name", e.target.value)} required maxLength={200} className="h-11 md:h-8" />
          {fieldErr("name") && <FieldError match>{fieldErr("name")}</FieldError>}
        </Field>

        <Field invalid={!!fieldErr("description")}>
          <FieldLabel optional>Description</FieldLabel>
          <textarea
            value={f.description ?? ""}
            onChange={(e) => set("description", e.target.value)}
            rows={3}
            className="w-full rounded-control border bg-card px-3 py-2 text-body outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <FieldDescription>The bot sends this with the product.</FieldDescription>
          {fieldErr("description") && <FieldError match>{fieldErr("description")}</FieldError>}
        </Field>

        <Field invalid={!!fieldErr("options")}>
          <FieldLabel optional>Options</FieldLabel>
          {f.options.length > 0 && (
            <ul aria-label="Options" className="flex flex-wrap gap-1.5">
              {f.options.map((o) => (
                <li key={o} className="inline-flex h-11 items-center md:h-8 overflow-hidden rounded-pill border border-chip-border bg-chip-bg text-ui text-chip-text">
                  <span className="pl-3 pr-1">{o}</span>
                  <button type="button" aria-label={`Remove option ${o}`} onClick={() => set("options", f.options.filter((x) => x !== o))} className="grid size-11 place-items-center hover:bg-chip-border/40 md:size-8">
                    <X aria-hidden className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {f.options.length < 20 && (
            <div className="flex gap-2">
              <Input
                value={pendingOption}
                maxLength={100}
                placeholder="e.g. M, or Red"
                aria-label="New option"
                className="h-11 md:h-8"
                onChange={(e) => setPendingOption(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addOption(); } }}
              />
              <Button type="button" variant="outline" className="h-11 md:h-8" onClick={addOption} disabled={!pendingOption.trim()}>Add</Button>
            </div>
          )}
          <FieldDescription>Sizes or colours the buyer picks from. Up to 20.</FieldDescription>
          {fieldErr("options") && <FieldError match>{fieldErr("options")}</FieldError>}
        </Field>

        <Field invalid={!!fieldErr("image") || !!fieldErr("image_url")}>
          <FieldLabel optional>Main photo</FieldLabel>
          {shownImage && (
            <div className="flex items-end gap-3">
              <img src={shownImage} alt={`Photo of ${f.name || "the product"}`} className="aspect-4/5 w-36 rounded-card-sm border object-cover object-top" />
              <Button type="button" size="sm" variant="ghost" className="h-11 md:h-7" onClick={removeImage}>Remove</Button>
            </div>
          )}
          {linkMode ? (
            <>
              <Input type="url" placeholder="https://…" aria-label="Photo link" value={f.image_url ?? ""} onChange={(e) => set("image_url", e.target.value)} className="h-11 md:h-8" />
              <Button type="button" size="sm" variant="link" className="min-h-11 self-start md:min-h-0" onClick={() => setLinkMode(false)}>Upload a photo instead</Button>
            </>
          ) : (
            <>
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}
                className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-card-sm border border-dashed bg-card px-4 py-4 text-center text-ui text-muted-foreground focus-within:ring-2 focus-within:ring-ring hover:bg-nav-hover"
              >
                <ImagePlus aria-hidden className="size-5" />
                <span><span className="font-semibold text-brand">Choose a photo</span> or drop it here</span>
                <span className="text-caption">JPEG, PNG, WebP or AVIF. Big photos are shrunk before upload.</span>
                <input type="file" accept={IMAGE_TYPES.join(",")} className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
              <Button type="button" size="sm" variant="link" className="min-h-11 self-start md:min-h-0" onClick={() => { setFile(null); setPreview(null); setLinkMode(true); }}>
                Paste a link instead
              </Button>
            </>
          )}
          <FieldDescription>The bot sends it as a link, and WhatsApp shows a preview.</FieldDescription>
          {(fieldErr("image") || fieldErr("image_url")) && <FieldError match>{fieldErr("image") || fieldErr("image_url")}</FieldError>}
        </Field>

        <Field invalid={!!fieldErr("images")}>
          <FieldLabel optional>More photos</FieldLabel>
          {(extras.length > 0 || queue.length > 0) && (
            <ul aria-label="More photos" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {[...extras.map((u) => ({ key: u, src: u, remove: () => removeExtra.mutate(u) })), ...queue.map((q) => ({ key: q.url, src: q.url, remove: () => unqueue(q) }))].map((t, i) => (
                <li key={t.key} className="relative aspect-4/5 overflow-hidden rounded-card-sm border bg-muted">
                  <img src={t.src} alt={`Extra photo ${i + 1}`} className="size-full object-cover object-top" />
                  <button type="button" aria-label={`Remove extra photo ${i + 1}`} onClick={t.remove} disabled={removeExtra.isPending} className="absolute right-1 top-1 grid size-11 place-items-center rounded-pill bg-card/90 backdrop-blur md:size-8">
                    <X aria-hidden className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {room > 0 && (
            <label className="flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-card-sm border border-dashed bg-card px-4 py-3 text-center text-ui text-muted-foreground focus-within:ring-2 focus-within:ring-ring hover:bg-nav-hover">
              <ImagePlus aria-hidden className="size-5" />
              <span><span className="font-semibold text-brand">Add photos</span>, up to {room} more</span>
              <input type="file" multiple accept={IMAGE_TYPES.join(",")} className="sr-only" onChange={(e) => { pickMore(e.target.files); e.target.value = ""; }} />
            </label>
          )}
          <FieldDescription>Back, detail and styled shots. The first photo above stays the cover. Removing a saved photo takes effect at once.</FieldDescription>
          {fieldErr("images") && <FieldError match>{fieldErr("images")}</FieldError>}
        </Field>

        <fieldset className="flex flex-col gap-3">
          <legend className="sr-only">Availability</legend>
          <label className="flex min-h-11 items-start gap-3">
            <input type="checkbox" role="switch" checked={f.hidden} onChange={(e) => set("hidden", e.target.checked)} className="mt-0.5 size-5 accent-brand" />
            <span><span className="font-semibold text-heading">Hidden</span><span className="block text-caption text-muted-foreground">The bot doesn't offer it.</span></span>
          </label>
          <label className="flex min-h-11 items-start gap-3">
            <input type="checkbox" role="switch" checked={f.sold_out} onChange={(e) => set("sold_out", e.target.checked)} className="mt-0.5 size-5 accent-brand" />
            <span><span className="font-semibold text-heading">Sold out</span><span className="block text-caption text-muted-foreground">Still listed as SOLD OUT, but it can't be ordered.</span></span>
          </label>
        </fieldset>

      </div>

      <SheetFooter className="flex-row border-t">
        {saved && (
          <Button type="button" variant="ghost" className="mr-auto h-11 text-bad-text md:h-8" onClick={() => setConfirmDelete(true)}>Delete</Button>
        )}
        <Button type="button" variant="outline" className="h-11 md:h-8" onClick={onDone}>Cancel</Button>
        <Button type="submit" className="h-11 md:h-8" loading={save.isPending}>Save</Button>
      </SheetFooter>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {saved?.code}?</DialogTitle>
            <DialogDescription>Buyers can't order it any more. Past orders keep their details. This can't be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" className="h-11 md:h-8" />}>Keep product</DialogClose>
            <Button type="button" variant="destructive" className="h-11 md:h-8" loading={del.isPending} onClick={() => del.mutate()}>Delete product</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
}
