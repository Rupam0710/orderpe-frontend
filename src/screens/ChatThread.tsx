import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getRouteApi, Link, useNavigate } from "@tanstack/react-router";
import {
  Avatar, AvatarFallback, Badge, Button, Composer, Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Field, FieldLabel,
  Input, Skeleton, toast,
} from "@stgai/nova-ui";
import { AlertCircle, ArrowLeft, Check, CheckCheck, Image, MapPin, MoreVertical } from "lucide-react";
import { ApiError, call, callList } from "../lib/api";
import { PAUSED, contactName, isErased, mergeMessages, windowHoursLeft } from "../lib/chat";
import { dateTime, inr, phone } from "../lib/format";
import { meQuery } from "../lib/session";
import { REFUSED } from "../lib/status";
import type { Contact, Message, Order, SendRefusedReason } from "../lib/types";
import { EmptyState, ErrorState, ItemThumbs, SectionLabel, StatusBadge } from "../components/ui";

const route = getRouteApi("/app/chats/$contactId");
const PAGE = 50;
type Page = { contact: Contact; messages: Message[] };

/** Keyed by contact, so one chat's messages never carry over into another. */
export function ChatThread() {
  const { contactId } = route.useParams();
  return <Thread key={contactId} id={contactId} />;
}

function Thread({ id }: { id: string }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data: me } = useQuery(meQuery);
  const base = `/api/contacts/${encodeURIComponent(id)}`;
  const [msgs, setMsgs] = useState<Message[]>([]);
  const [contact, setContact] = useState<Contact | null>(null);
  const [atStart, setAtStart] = useState(false);
  const [seed, setSeed] = useState<{ text: string; key: number }>();
  const lastId = msgs.at(-1)?.id ?? 0;

  // Newest page: first load, then every 30 s and on focus to pick up tick changes (§2.5 paging).
  const latest = useQuery({
    queryKey: ["thread", id],
    queryFn: () => call<Page>("seller", `${base}/messages`, { query: { limit: PAGE } }),
    refetchInterval: (q) => (q.state.status === "error" ? false : 30_000),
  });
  // New messages since the last one held (§5: 3 s). A full page means more are waiting:
  // the merge moves lastId, which changes the key and fetches again at once.
  const poll = useQuery({
    queryKey: ["thread", id, "after", lastId],
    queryFn: () => call<Page>("seller", `${base}/messages`, { query: { after_id: lastId, limit: PAGE } }),
    enabled: latest.isSuccess,
    refetchInterval: 3_000,
  });

  useEffect(() => {
    if (!latest.data) return;
    setContact(latest.data.contact);
    setMsgs((m) => {
      if (!m.length && latest.data.messages.length < PAGE) setAtStart(true);
      return mergeMessages(m, latest.data.messages);
    });
  }, [latest.data]);
  useEffect(() => {
    if (!poll.data) return;
    setContact(poll.data.contact); // keeps the reply window and bot state current
    setMsgs((m) => mergeMessages(m, poll.data.messages));
  }, [poll.data]);

  // Window scroll: follow new messages only when already at the bottom; hold position when older ones are prepended.
  const nearBottom = useRef(true);
  const heightBeforePrepend = useRef<number | null>(null);
  useEffect(() => {
    const onScroll = () => {
      nearBottom.current = innerHeight + scrollY >= document.documentElement.scrollHeight - 160;
    };
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, []);
  useLayoutEffect(() => {
    const h = document.documentElement.scrollHeight;
    if (heightBeforePrepend.current !== null) {
      scrollBy(0, h - heightBeforePrepend.current);
      heightBeforePrepend.current = null;
    } else if (nearBottom.current) {
      scrollTo(0, h);
    }
  }, [msgs]);

  const older = useMutation({
    mutationFn: () => call<Page>("seller", `${base}/messages`, { query: { before_id: msgs[0]?.id, limit: PAGE } }),
    onSuccess: (p) => {
      if (p.messages.length < PAGE) setAtStart(true);
      if (!p.messages.length) return;
      heightBeforePrepend.current = document.documentElement.scrollHeight;
      setMsgs((m) => mergeMessages(m, p.messages));
    },
    onError: (e) => toast.error(e.message),
  });

  const refreshLists = () => {
    qc.invalidateQueries({ queryKey: ["contacts"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const bot = useMutation({
    mutationFn: (action: "takeover" | "resume") => call<Contact>("seller", `${base}/${action}`, { method: "POST" }),
    onSuccess: (c, action) => {
      setContact((prev) => ({ ...prev, ...c }));
      toast.success(action === "takeover" ? "You've taken over. The bot is paused for 24 h." : "The bot is answering again.");
    },
    onError: (e) => toast.error(e.message),
    onSettled: refreshLists,
  });

  const send = useMutation({
    mutationFn: async (text: string) => {
      // Replying doesn't pause the bot (§2.5), so take over first or the bot keeps answering too.
      if (!contact?.bot_paused_until) {
        const c = await call<Contact>("seller", `${base}/takeover`, { method: "POST" });
        setContact((prev) => ({ ...prev, ...c }));
      }
      return call<Message>("seller", `${base}/messages`, { method: "POST", json: { text } });
    },
    onSuccess: (m) => {
      nearBottom.current = true;
      setMsgs((prev) => mergeMessages(prev, [m]));
      // The sent message moves lastId past anything the buyer wrote since the last poll; fetch those now.
      latest.refetch();
    },
    onError: (e, text) => {
      const reason = e instanceof ApiError ? (e.reason as SendRefusedReason | undefined) : undefined;
      toast.error(reason ? REFUSED[reason] ?? e.message : e.message);
      // gateway_error is stored as a failed message and arrives with the refetch; otherwise keep what was typed.
      if (reason === "gateway_error") latest.refetch();
      else setSeed({ text, key: Date.now() });
    },
    onSettled: refreshLists,
  });

  const orders = useQuery({
    queryKey: ["orders", { contactId: id }],
    queryFn: () => callList<Order>("seller", "/api/orders", { query: { contact_id: id, limit: 5 } }),
    enabled: latest.isSuccess,
  });

  const back = (
    <Button nativeButton={false} variant="ghost" size="sm" render={<Link to="/chats" search={true} />} className="mb-3 -ml-2 h-11 md:h-7 lg:hidden">
      <ArrowLeft aria-hidden /> Chats
    </Button>
  );

  if (latest.isPending) return <>{back}<ThreadSkeleton /></>;
  if (latest.isError) {
    if (latest.error instanceof ApiError && (latest.error.status === 404 || latest.error.status === 422)) {
      return <>{back}<EmptyState title="Chat not found">It may have been erased, or the link is wrong.</EmptyState></>;
    }
    return <>{back}<ErrorState error={latest.error} onRetry={() => latest.refetch()} /></>;
  }

  const c = contact ?? latest.data.contact;
  const shown = msgs.length ? msgs : latest.data.messages;
  const name = contactName(c);
  const erased = isErased(c);
  const hoursLeft = windowHoursLeft(c.last_inbound_at);
  const blocked: SendRefusedReason | null = erased
    ? "erased"
    : me?.channel.status !== "connected" ? "no_channel" : hoursLeft === 0 ? "outside_window" : null;

  return (
    <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_14rem] xl:items-start xl:gap-6">
    <div className="min-w-0">
      {back}
      {/* Sticky glass header: the thread scrolls the window, so who you're talking to stays in view. */}
      <div className="sticky top-[calc(var(--shell-top)+0.5rem)] z-20 rounded-card border bg-card/85 p-3 shadow-card backdrop-blur-md">
      <header className="flex flex-wrap items-center gap-3">
        <Avatar tone="soft" size="lg" name={name}><AvatarFallback /></Avatar>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl md:text-2xl">{name}</h1>
          {c.name && !erased && <p className="text-caption text-muted-foreground">{phone(c.phone)}</p>}
        </div>
        {!erased && (
          <div className="flex items-center gap-2">
            {c.bot_paused_until ? (
              <Button variant="outline" className="h-11 md:h-8" disabled={bot.isPending} onClick={() => bot.mutate("resume")}>Resume bot</Button>
            ) : (
              <Button variant="outline" className="h-11 md:h-8" disabled={bot.isPending} onClick={() => bot.mutate("takeover")}>Take over</Button>
            )}
            {me?.role === "owner" && <EraseMenu name={name} onErased={() => {
              qc.removeQueries({ queryKey: ["thread", id] });
              refreshLists();
              toast.success("Buyer data erased");
              navigate({ to: "/chats" });
            }} base={base} />}
          </div>
        )}
      </header>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {c.bot_paused_until ? (
          <Badge variant={c.paused_reason === "takeover" ? "neutral" : "warning"}>
            {PAUSED[c.paused_reason ?? "unknown"]} · bot paused until {dateTime(c.bot_paused_until)}
          </Badge>
        ) : (
          !erased && <Badge variant="success">Bot active</Badge>
        )}
        {c.opt_in === "out" && <Badge variant="outline">Opted out of offers</Badge>}
        {/* From 1280 px these move to the right rail. */}
        <span className="contents xl:hidden">
          {!!orders.data?.items.length && <span className="ml-1 text-caption text-muted-foreground">Orders</span>}
          {orders.data?.items.map((o) => (
            <Link
              key={o.id}
              to="/orders/$orderId"
              params={{ orderId: String(o.id) }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-control px-1.5 text-caption font-semibold text-heading hover:bg-nav-hover md:min-h-8"
            >
              #{o.number} <StatusBadge status={o.status} />
            </Link>
          ))}
        </span>
      </div>
      </div>

      <section role="log" aria-label={`Messages with ${name}`} className="flex flex-col gap-3 py-4">
        {atStart ? (
          shown.length > 0 && <p className="self-center text-caption text-muted-foreground">Start of the conversation</p>
        ) : (
          <Button variant="ghost" size="sm" className="h-11 self-center md:h-7" loading={older.isPending} onClick={() => older.mutate()}>Load older messages</Button>
        )}
        {shown.length === 0 && <p className="py-10 text-center text-muted-foreground">No messages</p>}
        {shown.map((m) => <Bubble key={m.id} m={m} name={name} />)}
      </section>

      {/* Docked above the mobile tab bar, like the order action bar. */}
      <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 -mx-4 bg-background/85 px-4 pt-2 pb-3 backdrop-blur-md md:bottom-0 md:mx-0 md:px-0">
        {blocked ? (
          <p role="status" className="rounded-card border bg-card px-4 py-3 text-ui">
            {REFUSED[blocked]}
            {blocked === "no_channel" && me?.role === "owner" && <> <Link to="/whatsapp" className="font-semibold text-brand underline">Connect WhatsApp</Link></>}
          </p>
        ) : (
          <>
            <Composer placeholder={`Message ${name}`} onSubmit={(t) => send.mutate(t)} busy={send.isPending} busyLabel="Sending…" compact seed={seed} />
            <p className="mt-1 px-1 text-caption text-muted-foreground">
              {c.bot_paused_until ? "" : "Sending takes over from the bot for 24 h. "}
              You can reply for {hoursLeft < 1 ? "under an hour" : `${Math.floor(hoursLeft)} h`} more.
            </p>
          </>
        )}
      </div>
    </div>
    <aside aria-label={`Orders from ${name}`} className="hidden rounded-card border bg-card p-4 shadow-card xl:sticky xl:top-[calc(var(--shell-top)+1.5rem)] xl:flex xl:flex-col xl:gap-2">
      <SectionLabel as="h2">Orders</SectionLabel>
      {orders.isPending ? <Skeleton className="bg-skel-base h-24 rounded-card" />
        : !orders.data?.items.length ? <p className="text-ui text-muted-foreground">No orders yet</p>
        : (
          <ul className="flex flex-col divide-y">
            {orders.data.items.map((o) => (
              <li key={o.id}>
                <Link to="/orders/$orderId" params={{ orderId: String(o.id) }} className="flex flex-col gap-1 rounded-control px-2 py-2 hover:bg-nav-hover">
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-heading">#{o.number}</span>
                    <span className="font-semibold text-heading">{inr(o.total_paise, true)}</span>
                  </span>
                  <span className="flex items-center justify-between gap-2">
                    <ItemThumbs items={o.items} size="size-8" />
                    <StatusBadge status={o.status} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
    </aside>
    </div>
  );
}

const istTime = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", timeStyle: "short" });
const istDay = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium" });
/** "1:12 pm" today, else "30 Dec 2026, 1:12 pm". */
const msgTime = (iso: string) => (istDay.format(new Date(iso)) === istDay.format(new Date()) ? istTime.format(new Date(iso)) : dateTime(iso));

const TICKS = {
  sent: { icon: Check, label: "Sent", className: "" },
  delivered: { icon: CheckCheck, label: "Delivered", className: "" },
  read: { icon: CheckCheck, label: "Read", className: "text-brand" },
} as const;

function Bubble({ m, name }: { m: Message; name: string }) {
  // An "other" message with text is a system notice (§3.5), shown centred.
  if (m.type === "other" && m.text) {
    return <p className="self-center rounded-pill bg-muted px-3 py-1 text-center text-caption text-muted-foreground">{m.text}</p>;
  }
  const out = m.direction === "out";
  const tick = m.status in TICKS ? TICKS[m.status as keyof typeof TICKS] : null;
  return (
    <article
      aria-label={out ? "Shop" : name}
      className={`rise flex max-w-[85%] flex-col gap-1 md:max-w-[70%] ${out ? "items-end self-end" : "items-start self-start"}`}
    >
      <div
        className={`px-3.5 py-2.5 text-ui whitespace-pre-wrap shadow-card [overflow-wrap:anywhere] ${
          out
            ? "bg-hero rounded-card-sm rounded-br-check border border-transparent"
            : "rounded-card-sm rounded-bl-check border bg-card text-text"
        } ${m.status === "failed" ? "border-bad-text! opacity-80" : ""}`}
      >
        <Body m={m} />
      </div>
      <p className="flex items-center gap-1 text-caption text-muted-foreground">
        <time dateTime={m.created_at} title={dateTime(m.created_at)}>{msgTime(m.created_at)}</time>
        {m.status === "failed" && (
          <span className="inline-flex items-center gap-1 font-semibold text-bad-text">
            <AlertCircle aria-hidden className="size-3" /> Not sent
          </span>
        )}
        {tick && (
          <span className={`inline-flex ${tick.className}`} title={tick.label}>
            <tick.icon aria-hidden className="size-3.5" /><span className="sr-only">{tick.label}</span>
          </span>
        )}
      </p>
    </article>
  );
}

function Body({ m }: { m: Message }) {
  if (m.type === "location" && m.location) {
    const l = m.location;
    return (
      <a
        href={`https://www.google.com/maps?q=${l.lat},${l.lng}`}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-start gap-1 font-semibold underline"
      >
        <MapPin aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>{l.name || "Location"}{l.address && <span className="block font-normal">{l.address}</span>}</span>
      </a>
    );
  }
  if (m.type === "image") {
    // media_url is the gateway's URL and isn't viewable in a browser (§3.5), so show a label with the caption.
    return (
      <>
        <span className="inline-flex items-center gap-1 font-semibold"><Image aria-hidden className="size-4" /> Photo</span>
        {m.text && <span className="block">{m.text}</span>}
      </>
    );
  }
  if (m.text) return <>{m.text}</>;
  return <span className="text-muted-foreground italic">{m.type === "template" ? "Template message" : "Unsupported message"}</span>;
}

/** Owner only (§2.5): irreversible, so the name must be typed to confirm. */
function EraseMenu({ name, base, onErased }: { name: string; base: string; onErased: () => void }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const erase = useMutation({
    mutationFn: () => call("seller", base, { method: "DELETE" }),
    onSuccess: onErased,
    onError: (e) => toast.error(e.message),
  });
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-11 md:size-8" aria-label="More actions" />}>
          <MoreVertical aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem variant="destructive" onClick={() => setOpen(true)}>Erase buyer data</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setTyped(""); }}>
        <DialogContent>
          <form
            onSubmit={(e) => { e.preventDefault(); if (typed.trim() === name) erase.mutate(); }}
            className="flex flex-col gap-4"
          >
            <DialogHeader>
              <DialogTitle>Erase {name}'s data?</DialogTitle>
              <DialogDescription>
                This deletes the chat and removes their name and number. Their orders stay, marked "Erased buyer". It can't be undone.
              </DialogDescription>
            </DialogHeader>
            <Field>
              <FieldLabel>Type <span className="font-semibold">{name}</span> to confirm</FieldLabel>
              <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoFocus className="h-11 md:h-8" />
            </Field>
            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" className="h-11 md:h-8" />}>Keep data</DialogClose>
              <Button type="submit" variant="destructive" className="h-11 md:h-8" loading={erase.isPending} disabled={typed.trim() !== name}>Erase data</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

function ThreadSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading chat" className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Skeleton className="bg-skel-base size-10 rounded-full" />
        <Skeleton className="bg-skel-base h-8 w-48" />
      </div>
      {[60, 45, 70, 50].map((w, i) => (
        <Skeleton key={i} className={`bg-skel-base h-12 rounded-card-sm ${i % 2 ? "self-end" : "self-start"}`} style={{ width: `${w}%` }} />
      ))}
    </div>
  );
}
