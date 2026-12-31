import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { ThemeMode, ThemeProvider, Toaster, TooltipProvider } from "@stgai/nova-ui";
import { ApiError, onUnauthorized } from "./lib/api";
import { orderpeTheme, useIsDark } from "./lib/theme";
import { makeRouter } from "./router";
import "./index.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Retry only network and server errors; a 4xx won't change on retry.
      retry: (n, e) => n < 2 && (!(e instanceof ApiError) || e.status === 0 || e.status >= 500),
      refetchIntervalInBackground: false,
    },
  },
});
const router = makeRouter(queryClient);

onUnauthorized.seller = () => {
  queryClient.clear();
  const here = router.state.location;
  if (here.pathname !== "/login") router.navigate({ to: "/login", search: { next: here.href } });
};

function App() {
  const dark = useIsDark();
  return (
    <ThemeProvider theme={orderpeTheme}>
      <ThemeMode dark={dark} />
      <TooltipProvider>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
        <Toaster />
      </TooltipProvider>
    </ThemeProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
