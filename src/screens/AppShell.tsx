import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Button, DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger, SegmentedControl, Sheet, SheetContent, SheetHeader, SheetTitle,
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarInset,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider,
} from "@stgai/nova-ui";
import {
  ChevronDown, ChevronRight, House, LogOut, Menu, MessageCircle, Package, Settings, ShoppingBag, Smartphone, UserRound, Users, type LucideIcon,
} from "lucide-react";
import { logout, meQuery } from "../lib/session";
import { setThemePref, useThemePref, type ThemePref } from "../lib/theme";
import type { Me } from "../lib/types";
import { OrderPeLogo } from "../components/ui";

type Nav = { to: "/" | "/orders" | "/chats" | "/products" | "/whatsapp" | "/settings" | "/staff" | "/account"; label: string; icon: LucideIcon };

const MAIN: Nav[] = [
  { to: "/", label: "Home", icon: House },
  { to: "/orders", label: "Orders", icon: ShoppingBag },
  { to: "/chats", label: "Chats", icon: MessageCircle },
  { to: "/products", label: "Products", icon: Package },
];
const OWNER: Nav[] = [
  { to: "/whatsapp", label: "WhatsApp", icon: Smartphone },
  { to: "/settings", label: "Settings", icon: Settings },
  { to: "/staff", label: "Staff", icon: Users },
];
const ACCOUNT: Nav = { to: "/account", label: "Account", icon: UserRound };

const THEMES = [
  { key: "light", label: "Light" },
  { key: "dark", label: "Dark" },
  { key: "system", label: "Auto" },
] as const;

function useActive() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (to: string) => (to === "/" ? path === "/" : path === to || path.startsWith(`${to}/`));
}

/** Top-level section ("orders" for /orders/12), so switching chat threads doesn't replay the page entrance. */
const useSection = () => useRouterState({ select: (s) => s.location.pathname.split("/")[1] });
/** A product page is photo-led, so it gets a wider frame than the other screens. */
const useWide = () => useRouterState({ select: (s) => /^\/products\/[^/]+$/.test(s.location.pathname) });

export function useLogout() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await logout(qc);
    navigate({ to: "/login", search: { next: undefined }, replace: true });
  };
}

export function ThemeToggle() {
  const pref = useThemePref();
  return <SegmentedControl label="Theme" options={THEMES} value={pref} onChange={(k) => setThemePref(k as ThemePref)} />;
}

/** The signed-in user's chip in the desktop header; opens account, settings, theme and log out. */
function UserMenu({ me, onLogout }: { me: Me; onLogout: () => void }) {
  const navigate = useNavigate();
  const pref = useThemePref();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<button type="button" aria-label={`Account menu for ${me.email}`} className="flex min-w-0 items-center gap-2.5 rounded-control px-2 py-1 text-left transition-colors hover:bg-nav-hover focus-visible:outline-2 focus-visible:outline-ring data-[popup-open]:bg-nav-hover" />}
      >
        <span aria-hidden className="bg-hero grid size-8 shrink-0 place-items-center rounded-full font-display text-caption font-bold text-on-hero">
          {me.email.charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-caption font-semibold text-heading">{me.email}</span>
          <span className="block text-caption capitalize text-muted-foreground">{me.role}</span>
        </span>
        <ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <span className="block truncate font-semibold text-heading">{me.tenant.name}</span>
            <span className="block truncate font-normal">{me.email} · <span className="capitalize">{me.role}</span></span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => navigate({ to: "/account" })}><UserRound aria-hidden /> Account and password</DropdownMenuItem>
        {me.role === "owner" && <DropdownMenuItem onClick={() => navigate({ to: "/settings" })}><Settings aria-hidden /> Shop settings</DropdownMenuItem>}
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Appearance</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={pref} onValueChange={(v) => setThemePref(v as ThemePref)}>
            {THEMES.map((t) => <DropdownMenuRadioItem key={t.key} value={t.key}>{t.label}</DropdownMenuRadioItem>)}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onLogout}><LogOut aria-hidden /> Log out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Shown on every page while WhatsApp isn't connected, so nobody misses that the bot has stopped. */
function ChannelStrip({ me, onWhatsApp }: { me: Me; onWhatsApp: boolean }) {
  const state = me.channel.status === "needs_qr" ? "WhatsApp needs a new QR scan"
    : me.channel.status === "connecting" ? "WhatsApp is still connecting" : "WhatsApp isn't connected";
  // Short enough that the action still fits on a 360 px phone.
  const text = `${state} · ${me.role === "owner" ? "the bot is paused" : "ask your shop owner"}`;
  return (
    <p role="status" data-channel-strip className="flex h-7 items-center justify-center gap-2 bg-(--orange-700) px-4 text-caption font-semibold text-on-hero md:px-6">
      <span className="truncate">{text}</span>
      {me.role === "owner" && !onWhatsApp && <Link to="/whatsapp" className="shrink-0 underline">Connect</Link>}
    </p>
  );
}

export function AppShell() {
  const { data: me } = useQuery(meQuery);
  const isActive = useActive();
  const section = useSection();
  const wide = useWide();
  const doLogout = useLogout();
  const [moreOpen, setMoreOpen] = useState(false);
  if (!me) return null; // ensured by the route's beforeLoad
  const extra = me.role === "owner" ? [...OWNER, ACCOUNT] : [ACCOUNT];
  const here = [...MAIN, ...OWNER, ACCOUNT].find((n) => n.to === `/${section}`);
  const connected = me.channel.status === "connected";

  return (
    <SidebarProvider>
      {/* Desktop and tablet (≥768 px, Nova's breakpoint): sidebar. Below that Nova hides it; the tab bar takes over. */}
      <Sidebar>
        <SidebarHeader className="p-4">
          <OrderPeLogo />
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {MAIN.map((n) => (
                  <SidebarMenuItem key={n.to}>
                    <SidebarMenuButton isActive={isActive(n.to)} render={<Link to={n.to} />}>
                      <n.icon aria-hidden /> {n.to === "/" ? "Dashboard" : n.label}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          <SidebarGroup>
            <SidebarGroupLabel>Shop</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {extra.map((n) => (
                  <SidebarMenuItem key={n.to}>
                    <SidebarMenuButton isActive={isActive(n.to)} render={<Link to={n.to} />}>
                      <n.icon aria-hidden /> {n.label}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="gap-3 p-4">
          <p className="truncate font-semibold text-heading">{me.tenant.name}</p>
          <Button variant="outline" size="sm" onClick={doLogout}><LogOut aria-hidden /> Log out</Button>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="min-w-0 bg-transparent">
        {/* Sticky header; its height is --shell-top (index.css), which the screens' own sticky parts sit below. */}
        <header className="sticky top-0 z-30">
          {!connected && <ChannelStrip me={me} onWhatsApp={isActive("/whatsapp")} />}
          <div className="bg-hero flex h-12 items-center justify-between gap-3 px-4 md:hidden">
            <p className="truncate font-display font-bold text-on-hero">{me.tenant.name}</p>
            <span className="flex shrink-0 items-center gap-1.5 text-caption font-semibold text-on-hero">
              <span aria-hidden className={`size-2 rounded-full ${connected ? "live-dot bg-ok-text" : "bg-warn-text"}`} />
              {connected ? "Bot on" : "Bot paused"}
            </span>
          </div>
          <div className="hidden md:block">
            <div className="flex h-14 items-center justify-between gap-4 border-b bg-card/85 px-6 backdrop-blur-md">
              <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-ui">
                <span className="truncate text-muted-foreground">{me.tenant.name}</span>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                <span aria-current="page" className="truncate font-semibold text-heading">{here?.to === "/" ? "Dashboard" : here?.label}</span>
              </nav>
              <UserMenu me={me} onLogout={doLogout} />
            </div>
          </div>
        </header>
        {/* Bottom padding clears the fixed tab bar on mobile. */}
        <main className={`mx-auto w-full p-4 pb-24 md:p-6 md:pb-6 ${wide ? "max-w-[96rem]" : "max-w-6xl"}`}>
          <div key={section} className="rise">
            <Outlet />
          </div>
        </main>
        {/* Desktop footer, pinned to the bottom of short pages. On phones the tab bar is the footer. */}
        <footer className="mt-auto hidden border-t bg-sidebar/70 md:block">
          <div className={`mx-auto flex w-full flex-wrap items-center justify-between gap-x-6 gap-y-1 px-6 py-4 text-caption text-muted-foreground ${wide ? "max-w-[96rem]" : "max-w-6xl"}`}>
            <p><span className="font-display font-bold text-heading">Order<span className="text-brand">Pe</span></span> · WhatsApp orders and UPI payments for your shop</p>
            <p>Buyers pay your UPI ID directly. OrderPe never holds the money. © {new Date().getFullYear()}</p>
          </div>
        </footer>
      </SidebarInset>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
        {MAIN.map((n) => (
          <Link
            key={n.to}
            to={n.to}
            aria-current={isActive(n.to) ? "page" : undefined}
            className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-caption text-muted-foreground transition-colors hover:bg-nav-hover hover:text-heading aria-[current=page]:font-semibold aria-[current=page]:text-brand"
          >
            <n.icon aria-hidden className="size-5" />
            {n.label}
          </Link>
        ))}
        <button type="button" onClick={() => setMoreOpen(true)} className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-caption text-muted-foreground transition-colors hover:bg-nav-hover hover:text-heading">
          <Menu aria-hidden className="size-5" />
          More
        </button>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-card pb-[env(safe-area-inset-bottom)]">
          <SheetHeader>
            <SheetTitle>{me.tenant.name}</SheetTitle>
          </SheetHeader>
          <ul className="flex flex-col px-2">
            {extra.map((n) => (
              <li key={n.to}>
                <Link to={n.to} onClick={() => setMoreOpen(false)} className="flex min-h-11 items-center gap-3 rounded-control px-3 text-heading hover:bg-nav-hover">
                  <n.icon aria-hidden className="size-5" /> {n.label}
                </Link>
              </li>
            ))}
            <li>
              <button type="button" onClick={doLogout} className="flex min-h-11 w-full items-center gap-3 rounded-control px-3 text-heading hover:bg-nav-hover">
                <LogOut aria-hidden className="size-5" /> Log out
              </button>
            </li>
          </ul>
          <div className="flex items-center justify-between gap-3 border-t px-5 py-4">
            <span className="text-ui font-semibold text-heading">Appearance</span>
            <ThemeToggle />
          </div>
        </SheetContent>
      </Sheet>
    </SidebarProvider>
  );
}
