import { createRootRouteWithContext, createRoute, createRouter, Outlet, redirect } from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";
import { tokens } from "./lib/api";
import { meQuery } from "./lib/session";
import { ORDER_STATUSES, type OrderStatus } from "./lib/types";
import { ErrorState } from "./components/ui";
import { Login } from "./screens/Login";
import { AppShell } from "./screens/AppShell";
import { Dashboard } from "./screens/Dashboard";
import { OrdersList } from "./screens/OrdersList";
import { OrderDetail } from "./screens/OrderDetail";
import { Chats } from "./screens/ChatsList";
import { ChatThread } from "./screens/ChatThread";
import { Account } from "./screens/Account";
import { Settings } from "./screens/Settings";
import { Staff } from "./screens/Staff";
import { WhatsApp } from "./screens/WhatsApp";
import { Products } from "./screens/Products";
import { ProductDetail } from "./screens/ProductDetail";

const root = createRootRouteWithContext<{ queryClient: QueryClient }>()({ component: Outlet });

/** Only same-app paths, so ?next= can't send someone off-site. */
const safeNext = (v: unknown) => (typeof v === "string" && v.startsWith("/") && !v.startsWith("//") ? v : undefined);

const login = createRoute({
  getParentRoute: () => root,
  path: "/login",
  validateSearch: (s: Record<string, unknown>) => ({ next: safeNext(s.next) }),
  component: Login,
});

const app = createRoute({
  getParentRoute: () => root,
  id: "app",
  beforeLoad: async ({ context, location }) => {
    if (!tokens.get("seller")) throw redirect({ to: "/login", search: { next: location.href } });
    return { me: await context.queryClient.ensureQueryData(meQuery) };
  },
  component: AppShell,
  errorComponent: ({ error, reset }) => (
    <main className="mx-auto max-w-md p-6"><ErrorState error={error} onRetry={reset} /></main>
  ),
});

const ownerOnly = ({ context }: { context: { me: { role: string } } }) => {
  if (context.me.role !== "owner") throw redirect({ to: "/" });
};

export type OrdersSearch = { status?: OrderStatus; page?: number };

const chats = createRoute({
  getParentRoute: () => app,
  path: "/chats",
  validateSearch: (s: Record<string, unknown>): { tab?: "needs_reply" } => ({ tab: s.tab === "needs_reply" ? "needs_reply" : undefined }),
  component: Chats,
});
// The thread is a child of the list: on desktop both panes show at once (§8 Chats).
const chatThread = createRoute({ getParentRoute: () => chats, path: "$contactId", component: ChatThread });

const routes = [
  createRoute({ getParentRoute: () => app, path: "/", component: Dashboard }),
  createRoute({
    getParentRoute: () => app,
    path: "/orders",
    validateSearch: (s: Record<string, unknown>): OrdersSearch => ({
      status: ORDER_STATUSES.includes(s.status as OrderStatus) ? (s.status as OrderStatus) : undefined,
      page: Number(s.page) > 1 ? Math.floor(Number(s.page)) : undefined,
    }),
    component: OrdersList,
  }),
  createRoute({ getParentRoute: () => app, path: "/orders/$orderId", component: OrderDetail }),
  chats.addChildren([chatThread]),
  createRoute({ getParentRoute: () => app, path: "/products", component: Products }),
  createRoute({ getParentRoute: () => app, path: "/products/$productId", component: ProductDetail }),
  createRoute({ getParentRoute: () => app, path: "/account", component: Account }),
  createRoute({ getParentRoute: () => app, path: "/whatsapp", beforeLoad: ownerOnly, component: WhatsApp }),
  createRoute({ getParentRoute: () => app, path: "/settings", beforeLoad: ownerOnly, component: Settings }),
  createRoute({ getParentRoute: () => app, path: "/staff", beforeLoad: ownerOnly, component: Staff }),
];

const routeTree = root.addChildren([login, app.addChildren(routes)]);

export function makeRouter(queryClient: QueryClient) {
  return createRouter({ routeTree, context: { queryClient }, defaultPreload: "intent", scrollRestoration: true });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof makeRouter>;
  }
}
