import { useState, type CSSProperties, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Badge, Button, Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
  Field, FieldDescription, FieldError, FieldLabel, Input, Skeleton, toast,
} from "@stgai/nova-ui";
import { KeyRound, Plus, UserMinus, Users } from "lucide-react";
import { ApiError, call } from "../lib/api";
import type { Role } from "../lib/types";
import { BuyerAvatar, ErrorState, PageHeader } from "../components/ui";

type User = { id: number; email: string; role: Role };
type Open = { kind: "add" } | { kind: "reset" | "remove"; user: User } | null;

// The server doesn't check the email's format (§2.3), so the client does.
export const looksLikeEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

export function Staff() {
  const q = useQuery({ queryKey: ["staff"], queryFn: () => call<User[]>("seller", "/api/tenant/staff") });
  const [open, setOpen] = useState<Open>(null);
  const add = <Button onClick={() => setOpen({ kind: "add" })} className="h-11 md:h-8"><Plus aria-hidden /> Add staff</Button>;

  return (
    <>
      <PageHeader title="Staff" actions={add} />
      {q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : !q.data ? (
        <>
          <Skeleton className="bg-skel-base mb-4 h-32 rounded-card md:mb-6" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="bg-skel-base h-40 rounded-card" />)}</div>
        </>
      ) : (
        <>
          <section aria-label="Team summary" className="bg-hero relative isolate mb-4 overflow-hidden rounded-card p-5 shadow-card md:mb-6 md:p-6">
            <span aria-hidden className="bloom -right-16 -top-24 -z-10 size-64 bg-hero-bloom-cool opacity-70" />
            <div className="flex items-center gap-4">
              <span className="grid size-14 shrink-0 place-items-center rounded-full bg-on-hero/15 backdrop-blur" aria-hidden><Users className="size-7" /></span>
              <div className="min-w-0">
                <p className="text-caption font-semibold uppercase tracking-eyebrow-wide text-on-hero">Your team</p>
                <p className="font-display text-2xl font-bold text-on-hero md:text-3xl">
                  {q.data.length} {q.data.length === 1 ? "person" : "people"}
                </p>
                <p className="text-ui text-on-hero">Staff can handle orders, chats and products. They can't change settings, WhatsApp or staff.</p>
              </div>
            </div>
          </section>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[...q.data].sort((a, b) => (a.role === b.role ? 0 : a.role === "owner" ? -1 : 1)).map((u, i) => (
              <li key={u.id} className="rise" style={{ "--i": i } as CSSProperties}>
                <article className={`flex h-full flex-col rounded-card border bg-card shadow-card ${u.role === "staff" ? "lift" : ""}`}>
                  <div className="flex flex-1 items-center gap-3 p-4">
                    <BuyerAvatar name={u.email} className="size-12 text-lead" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-heading" title={u.email}>{u.email}</p>
                      <Badge variant={u.role === "owner" ? "brand" : "neutral"} className="mt-1">{u.role === "owner" ? "Owner" : "Staff"}</Badge>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 border-t px-4 py-3">
                    {u.role === "staff" ? (
                      <>
                        <Button size="sm" variant="outline" className="h-11 flex-1 md:h-8" onClick={() => setOpen({ kind: "reset", user: u })}><KeyRound aria-hidden /> Reset password</Button>
                        <Button size="sm" variant="ghost" className="h-11 text-destructive md:h-8" onClick={() => setOpen({ kind: "remove", user: u })}><UserMinus aria-hidden /> Remove</Button>
                      </>
                    ) : (
                      <p className="flex min-h-11 items-center text-caption text-muted-foreground md:min-h-8">Full access, including settings, WhatsApp and staff</p>
                    )}
                  </div>
                </article>
              </li>
            ))}
            <li className="rise" style={{ "--i": q.data.length } as CSSProperties}>
              <button
                type="button"
                onClick={() => setOpen({ kind: "add" })}
                className="group lift flex h-full min-h-40 w-full flex-col items-center justify-center gap-2 rounded-card border border-dashed bg-card/60 p-4 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span className="bg-hero grid size-12 place-items-center rounded-full motion-safe:transition-transform motion-safe:group-hover:rotate-90" aria-hidden><Plus className="size-6" /></span>
                <span className="font-semibold text-heading">Add a team member</span>
                <span className="text-caption text-muted-foreground">{q.data.length === 1 ? "Share the work of orders and chats." : "They sign in with their own email."}</span>
              </button>
            </li>
          </ul>
        </>
      )}

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent>
          {open?.kind === "add" && <AddForm onDone={() => setOpen(null)} />}
          {open?.kind === "reset" && <ResetForm user={open.user} onDone={() => setOpen(null)} />}
          {open?.kind === "remove" && <RemoveForm user={open.user} onDone={() => setOpen(null)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Errors land on the email or password field when they name one, else a toast. */
function useStaffMutation<T>(fn: (body: T) => Promise<unknown>, onSuccess: (body: T) => void) {
  const qc = useQueryClient();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const m = useMutation({
    mutationFn: fn,
    onMutate: () => setErrors({}),
    onSuccess: (_r, body) => { qc.invalidateQueries({ queryKey: ["staff"] }); onSuccess(body); },
    onError: (e) => {
      const err = e instanceof ApiError ? e : new ApiError(0, "Something went wrong. Try again.");
      if (err.status === 409) setErrors({ email: err.message });
      else if (err.field === "password") setErrors({ password: err.message });
      else toast.error(err.message);
    },
  });
  return { m, errors, setErrors };
}

function AddForm({ onDone }: { onDone: () => void }) {
  const { m, errors, setErrors } = useStaffMutation(
    (b: { email: string; password: string }) => call("seller", "/api/tenant/staff", { method: "POST", json: b }),
    (b) => { toast.success(`Added ${b.email}. Share the password with them yourself.`); onDone(); },
  );
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")).trim();
    if (!looksLikeEmail(email)) return setErrors({ email: "Enter an email like name@example.com" });
    m.mutate({ email, password: String(f.get("password")) });
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <DialogHeader>
        <DialogTitle>Add staff</DialogTitle>
        <DialogDescription>They sign in with this email and password. Nothing is sent to them.</DialogDescription>
      </DialogHeader>
      <Field invalid={!!errors.email}>
        <FieldLabel>Email</FieldLabel>
        <Input name="email" type="email" autoComplete="off" maxLength={254} autoFocus className="h-11 md:h-8" />
        {errors.email && <FieldError match>{errors.email}</FieldError>}
      </Field>
      <Field invalid={!!errors.password}>
        <FieldLabel>Password</FieldLabel>
        <Input name="password" type="password" autoComplete="new-password" maxLength={200} className="h-11 md:h-8" />
        {errors.password ? <FieldError match>{errors.password}</FieldError> : <FieldDescription>At least 10 characters.</FieldDescription>}
      </Field>
      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" className="h-11 md:h-8" />}>Cancel</DialogClose>
        <Button type="submit" className="h-11 md:h-8" loading={m.isPending}>Add staff</Button>
      </DialogFooter>
    </form>
  );
}

function ResetForm({ user, onDone }: { user: User; onDone: () => void }) {
  const { m, errors, setErrors } = useStaffMutation(
    (password: string) => call("seller", `/api/tenant/staff/${user.id}/password`, { method: "PUT", json: { password } }),
    () => { toast.success("Password reset. They have been signed out; share the new password with them."); onDone(); },
  );
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password"));
    if (password !== f.get("confirm")) return setErrors({ confirm: "The two passwords don't match" });
    m.mutate(password);
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <DialogHeader>
        <DialogTitle>Reset password for {user.email}</DialogTitle>
        <DialogDescription>They'll be signed out on every device. Nothing is sent to them: tell them the new password yourself.</DialogDescription>
      </DialogHeader>
      <Field invalid={!!errors.password}>
        <FieldLabel>New password</FieldLabel>
        <Input name="password" type="password" autoComplete="new-password" maxLength={200} autoFocus className="h-11 md:h-8" />
        {errors.password ? <FieldError match>{errors.password}</FieldError> : <FieldDescription>At least 10 characters.</FieldDescription>}
      </Field>
      <Field invalid={!!errors.confirm}>
        <FieldLabel>Confirm new password</FieldLabel>
        <Input name="confirm" type="password" autoComplete="new-password" maxLength={200} className="h-11 md:h-8" />
        {errors.confirm && <FieldError match>{errors.confirm}</FieldError>}
      </Field>
      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" className="h-11 md:h-8" />}>Cancel</DialogClose>
        <Button type="submit" className="h-11 md:h-8" loading={m.isPending}>Reset password</Button>
      </DialogFooter>
    </form>
  );
}

function RemoveForm({ user, onDone }: { user: User; onDone: () => void }) {
  const { m } = useStaffMutation(
    () => call("seller", `/api/tenant/staff/${user.id}`, { method: "DELETE" }),
    () => { toast.success(`Removed ${user.email}. They have been signed out.`); onDone(); },
  );
  return (
    <form onSubmit={(e) => { e.preventDefault(); m.mutate(undefined); }} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Remove {user.email}?</DialogTitle>
        <DialogDescription>They'll be signed out at once and can't sign in again. Orders and chats they handled stay.</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" className="h-11 md:h-8" />}>Keep</DialogClose>
        <Button type="submit" variant="destructive" className="h-11 md:h-8" loading={m.isPending}>Remove</Button>
      </DialogFooter>
    </form>
  );
}
