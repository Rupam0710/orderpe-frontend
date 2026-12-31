import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { call, tokens } from "./api";
import type { Me, Role } from "./types";

export const meQuery = queryOptions({
  queryKey: ["me"],
  queryFn: () => call<Me>("seller", "/api/auth/me"),
  staleTime: 60_000,
});

export async function login(qc: QueryClient, email: string, password: string) {
  const r = await call<{ token: string; role: Role; tenant_id: number }>("seller", "/api/auth/login", {
    method: "POST",
    json: { email, password },
  });
  qc.clear();
  tokens.set("seller", r.token);
  return qc.fetchQuery(meQuery);
}

export async function logout(qc: QueryClient) {
  // The session is cleared on the client whether or not the server call succeeds.
  await call("seller", "/api/auth/logout", { method: "POST" }).catch(() => {});
  tokens.clear("seller");
  qc.clear();
}
