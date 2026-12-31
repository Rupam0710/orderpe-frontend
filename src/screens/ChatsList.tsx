import { useEffect, useState, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { getRouteApi, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { Avatar, AvatarFallback, Badge, Button, Input, SegmentedControl, Skeleton } from "@stgai/nova-ui";
import { Search } from "lucide-react";
import { callList } from "../lib/api";
import { PAUSED, contactName, isErased, preview } from "../lib/chat";
import { agoFrom, dateTime, phone } from "../lib/format";
import type { ContactRow } from "../lib/types";
import { EmptyState, ErrorState, PageHeader } from "../components/ui";

const route = getRouteApi("/app/chats");
const PAGE = 50;
const TABS = [
  { key: "all", label: "All" },
  { key: "needs_reply", label: "Needs reply" },
] as const;

/** Below 1024 px (the spec's desktop) one pane at a time: list, or the open thread. From 1024 px the list stays beside the thread. */
export function Chats() {
  const open = useRouterState({ select: (s) => s.location.pathname.startsWith("/chats/") });
  return (
    <div className="lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start lg:gap-6">
      {/* Sticky with its own scroll, so the thread keeps the window's scroll. */}
      <aside aria-label="Chat list" className={`${open ? "hidden lg:block" : ""} lg:sticky lg:top-[calc(var(--shell-top)+1.5rem)] lg:max-h-[calc(100dvh-var(--shell-top)-3rem)] lg:overflow-y-auto`}>
        <ChatsList />
      </aside>
      {open ? <Outlet /> : (
        <div className="hidden lg:block lg:pt-14">
          <EmptyState title="Pick a chat">The conversation opens here.</EmptyState>
        </div>
      )}
    </div>
  );
}

function ChatsList() {
  const { tab } = route.useSearch();
  const navigate = useNavigate(); // no `from`: the list also renders under /chats/$contactId
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [pages, setPages] = useState(1);

  // Search after a short pause in typing, not on every key.
  useEffect(() => {
    const t = setTimeout(() => { setQ(text.trim()); setPages(1); }, 300);
    return () => clearTimeout(t);
  }, [text]);

  // shortcut: "Load more" grows one list up to the 200-row server cap; switch to useInfiniteQuery if shops pass 200 chats.
  const limit = Math.min(PAGE * pages, 200);
  const needsReply = tab === "needs_reply" ? true : undefined;
  const list = useQuery({
    queryKey: ["contacts", { needsReply, q, limit }],
    queryFn: () => callList<ContactRow>("seller", "/api/contacts", { query: { needs_reply: needsReply, q, limit } }),
    placeholderData: (prev, prevQuery) => {
      const k = prevQuery?.queryKey[1] as { needsReply?: boolean; q: string } | undefined;
      return k?.needsReply === needsReply && k?.q === q ? prev : undefined;
    },
    refetchInterval: 10_000,
  });

  return (
    <>
      <PageHeader title="Chats">
        {list.data && (
          <p className="flex items-center gap-2 text-ui text-muted-foreground">
            <span className="live-dot size-2 bg-ok-text" aria-hidden />
            {list.data.total} {list.data.total === 1 ? "buyer" : "buyers"} · updates every 10 s
          </p>
        )}
      </PageHeader>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SegmentedControl
          label="Show chats"
          options={TABS}
          value={tab ?? "all"}
          onChange={(k) => { setPages(1); navigate({ to: ".", search: { tab: k === "all" ? undefined : k } }); }}
        />
        <div className="relative min-w-0 flex-1 basis-56">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search by name or phone"
            placeholder="Search by name or phone"
            value={text}
            maxLength={100}
            onChange={(e) => setText(e.target.value)}
            className="h-11 pl-9 md:h-8"
          />
        </div>
      </div>

      {list.isPending ? (
        <div role="status" aria-busy="true" aria-label="Loading chats" className="flex flex-col gap-2">
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="bg-skel-base h-18 rounded-card" />)}
        </div>
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : list.data.items.length === 0 ? (
        q ? <EmptyState title="No chats match">Try another name or number.</EmptyState>
          : needsReply ? <EmptyState title="Nobody is waiting">Chats the bot hands over to you show up here.</EmptyState>
          : <EmptyState title="No chats yet">Buyers appear here when they message your WhatsApp number.</EmptyState>
      ) : (
        <>
          <ul className="divide-y overflow-hidden rounded-card border bg-card shadow-card">
            {list.data.items.map((c, i) => <ChatRow key={c.id} c={c} i={i} />)}
          </ul>
          {list.data.items.length < Math.min(list.data.total, 200) && (
            <Button variant="outline" className="mt-4 h-11 w-full md:h-8" loading={list.isFetching} onClick={() => setPages((n) => n + 1)}>
              Load more ({list.data.total - list.data.items.length} left)
            </Button>
          )}
        </>
      )}
    </>
  );
}

function ChatRow({ c, i }: { c: ContactRow; i: number }) {
  const name = contactName(c);
  const at = c.last_message?.created_at ?? c.last_inbound_at;
  // Asked for a person or not understood: the buyer is waiting on the shop.
  const waiting = !!c.bot_paused_until && (c.paused_reason === "asked" || c.paused_reason === "not_understood");
  return (
    <li className="rise" style={{ "--i": Math.min(i, 12) } as CSSProperties}>
      <Link
        to="/chats/$contactId"
        params={{ contactId: String(c.id) }}
        search={true}
        className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-nav-hover active:bg-nav-hover data-[status=active]:bg-nav-active-bg"
      >
        <span className="relative flex shrink-0">
          <Avatar tone="soft" name={name}><AvatarFallback /></Avatar>
          {waiting && <span className="live-dot absolute -right-0.5 -top-0.5 size-3 border-2 border-card bg-warn-text" aria-hidden />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate font-semibold text-heading">{name}</p>
            {at && <time dateTime={at} title={dateTime(at)} className="shrink-0 text-caption text-muted-foreground">{agoFrom(at)}</time>}
          </div>
          {c.name && !isErased(c) && <p className="truncate text-caption text-muted-foreground">{phone(c.phone)}</p>}
          <p className="mt-0.5 truncate text-ui">{preview(c.last_message)}</p>
          {(c.bot_paused_until || c.opt_in === "out" || c.order_count > 0) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {c.bot_paused_until && (
                <Badge variant={c.paused_reason === "takeover" ? "neutral" : "warning"} className="max-w-full" title={`${PAUSED[c.paused_reason ?? "unknown"]} · until ${dateTime(c.bot_paused_until)}`}>
                  <span className="truncate">{PAUSED[c.paused_reason ?? "unknown"]} · until {dateTime(c.bot_paused_until)}</span>
                </Badge>
              )}
              {c.opt_in === "out" && <Badge variant="outline">Opted out</Badge>}
              {c.order_count > 0 && (
                <span className="text-caption text-muted-foreground">{c.order_count} {c.order_count === 1 ? "order" : "orders"}</span>
              )}
            </div>
          )}
        </div>
      </Link>
    </li>
  );
}
