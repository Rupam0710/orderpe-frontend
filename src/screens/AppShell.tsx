import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Alert, AlertAction, AlertDescription, Button, SegmentedControl, Sheet, SheetContent, SheetHeader, SheetTitle,
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarInset,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider,
} from "@stgai/nova-ui";
import {
  House, LogOut, Menu, MessageCircle, Package, Settings, ShoppingBag, Smartphone, UserRound, Users, type LucideIcon,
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

function ChannelBanner({ me }: { me: Me }) {
  if (me.channel.status === "connected") return null;
  const text = me.channel.status === "needs_qr"
    ? "WhatsApp needs a fresh QR scan. The bot can't reply until you reconnect."
    : me.channel.status === "connecting"
      ? "WhatsApp is still connecting."
      : "WhatsApp isn't connected. The bot can't take orders or reply to buyers.";
  return (
    <Alert variant="warning" className="mb-4">
      <AlertDescription>{me.role === "owner" ? text : `${text} Ask your shop owner to connect it.`}</AlertDescription>
      {me.role === "owner" && (
        <AlertAction><Button nativeButton={false} size="sm" variant="outline" render={<Link to="/whatsapp" />}>Connect</Button></AlertAction>
      )}
    </Alert>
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
          <div className="min-w-0">
            <p className="truncate font-semibold text-heading">{me.tenant.name}</p>
            <p className="truncate text-caption text-muted-foreground">{me.email} · {me.role}</p>
          </div>
          <Button variant="outline" size="sm" onClick={doLogout}><LogOut aria-hidden /> Log out</Button>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="min-w-0 bg-transparent">
        <div className="bg-hero flex items-center justify-between px-4 py-3 md:hidden">
          <p className="truncate font-display font-bold text-on-hero">{me.tenant.name}</p>
        </div>
        {/* Bottom padding clears the fixed tab bar on mobile. */}
        <main className={`mx-auto w-full p-4 pb-24 md:p-6 md:pb-6 ${wide ? "max-w-[96rem]" : "max-w-6xl"}`}>
          {!isActive("/whatsapp") && <ChannelBanner me={me} />}
          <div key={section} className="rise">
            <Outlet />
          </div>
        </main>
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
