import { useState, type CSSProperties, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge, Button, Field, FieldDescription, FieldError, FieldLabel, Input, toast } from "@stgai/nova-ui";
import { KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { ApiError, call } from "../lib/api";
import { meQuery } from "../lib/session";
import { BuyerAvatar, PageHeader } from "../components/ui";
import { useLogout } from "./AppShell";

type Errors = Partial<Record<"current_password" | "new_password" | "confirm", string>>;

export function Account() {
  const { data: me } = useQuery(meQuery);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [newLen, setNewLen] = useState(0);
  const doLogout = useLogout();
  const owner = me?.role === "owner";

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const current_password = String(f.get("current_password"));
    const new_password = String(f.get("new_password"));
    if (new_password !== f.get("confirm")) return setErrors({ confirm: "The two new passwords don't match" });
    setBusy(true);
    setErrors({});
    try {
      await call("seller", "/api/auth/password", { method: "POST", json: { current_password, new_password } });
      form.reset();
      setNewLen(0);
      toast.success("Password changed. Other devices were signed out.");
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : new ApiError(0, "Something went wrong. Try again.");
      // 403 here means the current password is wrong (§2.2), not a role problem.
      if (apiErr.status === 403) setErrors({ current_password: apiErr.message });
      else if (apiErr.field === "new_password") setErrors({ new_password: apiErr.message });
      else toast.error(apiErr.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Account" />
      <section aria-label="Profile" className="bg-hero relative isolate mb-4 overflow-hidden rounded-card p-5 shadow-card md:mb-6 md:p-6">
        <span aria-hidden className="bloom -right-16 -top-24 -z-10 size-64 bg-hero-bloom-cool opacity-70" />
        <span aria-hidden className="bloom -bottom-28 left-1/3 -z-10 size-56 bg-hero-bloom-warm opacity-40" />
        <div className="flex items-center gap-4">
          <BuyerAvatar name={me?.email ?? ""} className="size-16 text-2xl ring-4 ring-on-hero/25" />
          <div className="min-w-0">
            <p className="truncate font-display text-xl font-bold text-on-hero md:text-2xl">{me?.email}</p>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-ui text-on-hero">
              <span className="rounded-pill bg-on-hero/15 px-3 py-0.5 text-caption font-semibold backdrop-blur">{owner ? "Owner" : "Staff"}</span>
              {me?.tenant.name}
            </p>
          </div>
        </div>
      </section>

      <div className="grid items-start gap-4 md:gap-6 lg:grid-cols-[3fr_2fr]">
      <section aria-labelledby="password-heading" className="rise flex flex-col rounded-card border bg-card shadow-card">
        <div className="px-5 pt-5">
          <h2 id="password-heading" className="flex items-center gap-2 text-lead text-heading"><KeyRound aria-hidden className="size-5 text-brand" /> Change password</h2>
          <p className="mt-1 text-ui text-muted-foreground">Your other devices will be signed out. This one stays signed in.</p>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-4 p-5" noValidate>
          {/* Lets password managers save the new password against the right account. */}
          <input type="email" name="username" autoComplete="username" value={me?.email ?? ""} readOnly hidden />
          <Field invalid={!!errors.current_password}>
            <FieldLabel>Current password</FieldLabel>
            <Input name="current_password" type="password" autoComplete="current-password" required maxLength={200} className="h-11 md:h-8" />
            {errors.current_password && <FieldError match>{errors.current_password}</FieldError>}
          </Field>
          <Field invalid={!!errors.new_password}>
            <FieldLabel>New password</FieldLabel>
            <Input name="new_password" type="password" autoComplete="new-password" required minLength={10} maxLength={200} className="h-11 md:h-8" onChange={(e) => setNewLen(e.target.value.length)} />
            {/* Live length meter against the server's 10-character minimum. */}
            <div aria-hidden className="h-1.5 overflow-hidden rounded-pill bg-muted">
              <div className={`h-full origin-left motion-safe:transition-[transform,background-color] motion-safe:duration-300 ${newLen >= 10 ? "bg-ok-text" : "bg-gradient-action"}`} style={{ transform: `scaleX(${Math.min(1, newLen / 10)})` }} />
            </div>
            {errors.new_password ? <FieldError match>{errors.new_password}</FieldError> : (
              <FieldDescription>{newLen >= 10 ? "Long enough." : `At least 10 characters${newLen ? ` (${newLen} so far)` : ""}.`}</FieldDescription>
            )}
          </Field>
          <Field invalid={!!errors.confirm}>
            <FieldLabel>Confirm new password</FieldLabel>
            <Input name="confirm" type="password" autoComplete="new-password" required maxLength={200} className="h-11 md:h-8" />
            {errors.confirm && <FieldError match>{errors.confirm}</FieldError>}
          </Field>
          <Button type="submit" className="h-11 self-start max-md:w-full md:h-8" loading={busy}>Change password</Button>
        </form>
      </section>

      <section aria-labelledby="access-heading" className="rise flex flex-col gap-4 rounded-card border bg-card p-5 shadow-card" style={{ "--i": 1 } as CSSProperties}>
        <h2 id="access-heading" className="flex items-center gap-2 text-lead text-heading"><ShieldCheck aria-hidden className="size-5 text-brand" /> Your access</h2>
        <dl className="flex flex-col gap-3 text-ui">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Role</dt>
            <dd><Badge variant={owner ? "brand" : "neutral"}>{owner ? "Owner" : "Staff"}</Badge></dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Shop</dt>
            <dd className="truncate font-semibold text-heading">{me?.tenant.name}</dd>
          </div>
        </dl>
        <p className="text-ui text-muted-foreground">
          {owner
            ? "You can manage orders, chats and products, and change settings, WhatsApp and staff."
            : "You can handle orders, chats and products. Settings, WhatsApp and staff are for the shop owner."}
        </p>
        <Button variant="outline" className="h-11 self-start max-md:w-full md:h-8" onClick={doLogout}><LogOut aria-hidden /> Log out</Button>
      </section>
      </div>
    </>
  );
}
