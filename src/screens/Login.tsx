import { useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getRouteApi, useNavigate } from "@tanstack/react-router";
import {
  Alert, AlertDescription, Button, Card, CardContent, CardDescription, CardHeader, CardTitle,
  Field, FieldError, FieldLabel, Input, Popover, PopoverContent, PopoverTrigger,
} from "@stgai/nova-ui";
import { ApiError } from "../lib/api";
import { login } from "../lib/session";
import { OrderPeLogo } from "../components/ui";

const route = getRouteApi("/login");

export function Login() {
  const { next } = route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [now, setNow] = useState(Date.now());

  // Tick only while locked out, to count down Retry-After.
  useEffect(() => {
    if (lockedUntil <= Date.now()) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [lockedUntil]);
  const secondsLeft = Math.max(0, Math.ceil((lockedUntil - now) / 1000));

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await login(qc, String(f.get("email")), String(f.get("password")));
      navigate({ to: next ?? "/", replace: true });
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : new ApiError(0, "Something went wrong. Try again.");
      if (apiErr.status === 429) {
        setLockedUntil(Date.now() + (apiErr.retryAfter ?? 60) * 1000);
        setNow(Date.now());
      }
      setError(apiErr);
    } finally {
      setBusy(false);
    }
  }

  const fieldErr = (name: string) => (error?.field === name ? error.message : undefined);
  const formErr = error && !error.field ? (error.status === 429 ? null : error.message) : null;

  return (
    <main className="bg-hero relative isolate flex min-h-dvh items-center justify-center overflow-hidden p-4">
      <span aria-hidden className="bloom -left-24 -top-24 -z-10 size-96 bg-hero-bloom-cool opacity-70" />
      <span aria-hidden className="bloom -bottom-32 -right-24 -z-10 size-96 bg-hero-bloom-warm opacity-60" />
      <Card className="rise w-full max-w-sm shadow-card">
        <CardHeader className="gap-3">
          <OrderPeLogo size={40} />
          <CardTitle className="font-display text-xl text-heading">Sign in to your shop</CardTitle>
          <CardDescription>Orders, chats and payments from your WhatsApp.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
            {formErr && (
              <Alert variant="destructive" role="alert"><AlertDescription>{formErr}</AlertDescription></Alert>
            )}
            {secondsLeft > 0 && (
              <Alert variant="warning" role="alert">
                <AlertDescription>
                  Too many failed attempts. Try again in {secondsLeft >= 60 ? `${Math.ceil(secondsLeft / 60)} min` : `${secondsLeft} s`}.
                </AlertDescription>
              </Alert>
            )}
            <Field invalid={!!fieldErr("email")}>
              <FieldLabel>Email</FieldLabel>
              <Input name="email" type="email" autoComplete="username" required maxLength={254} size="lg" className="h-11 md:h-10" />
              {fieldErr("email") && <FieldError match>{fieldErr("email")}</FieldError>}
            </Field>
            <Field invalid={!!fieldErr("password")}>
              <FieldLabel>Password</FieldLabel>
              <Input name="password" type="password" autoComplete="current-password" required maxLength={200} size="lg" className="h-11 md:h-10" />
              {fieldErr("password") && <FieldError match>{fieldErr("password")}</FieldError>}
            </Field>
            <Button type="submit" size="lg" className="h-11 md:h-10" loading={busy} disabled={secondsLeft > 0}>Sign in</Button>
            <Popover>
              <PopoverTrigger render={<Button type="button" variant="link" size="sm" className="min-h-11 self-center md:min-h-0" />}>
                Forgot password?
              </PopoverTrigger>
              <PopoverContent className="text-ui">
                Staff: ask your shop owner to reset it. Owners: contact OrderPe support.
              </PopoverContent>
            </Popover>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
