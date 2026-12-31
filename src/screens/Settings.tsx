import { useId, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Button, Field, FieldDescription, FieldError, FieldLabel, Input, Skeleton, toast,
} from "@stgai/nova-ui";
import { Bot, MessageSquareText, Palette, Store, Wallet, type LucideIcon } from "lucide-react";
import { ApiError, call } from "../lib/api";
import { meQuery } from "../lib/session";
import type { Settings as S, TemplateEvent } from "../lib/types";
import { ErrorState, PageHeader } from "../components/ui";
import { ThemeToggle } from "./AppShell";

const EVENTS: [TemplateEvent, string][] = [
  ["order_paid", "Payment received"],
  ["order_shipped", "Shipped"],
  ["order_delivered", "Delivered"],
  ["order_cancelled", "Cancelled"],
  ["payment_reminder", "Payment reminder"],
];

export function Settings() {
  const q = useQuery({ queryKey: ["settings"], queryFn: () => call<S>("seller", "/api/tenant/settings") });
  const { data: me } = useQuery(meQuery);
  if (q.isError) return <><PageHeader title="Settings" /><ErrorState error={q.error} onRetry={() => q.refetch()} /></>;
  if (!q.data) return (
    <>
      <PageHeader title="Settings" />
      <Skeleton className="bg-skel-base mb-4 h-32 rounded-card md:mb-6" />
      <div className="grid gap-4 md:gap-6 lg:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="bg-skel-base h-56 rounded-card" />)}</div>
    </>
  );
  const s = q.data;
  const num = (v: FormDataEntryValue | null) => Number(v);

  return (
    <>
      <PageHeader title="Settings" />
      <section aria-label="Shop summary" className="bg-hero relative isolate mb-4 overflow-hidden rounded-card p-5 shadow-card md:mb-6 md:p-6">
        <span aria-hidden className="bloom -right-16 -top-24 -z-10 size-64 bg-hero-bloom-cool opacity-70" />
        <p className="text-caption font-semibold uppercase tracking-eyebrow-wide text-on-hero">Your shop</p>
        <p className="mt-1 truncate font-display text-2xl font-bold text-on-hero md:text-3xl">{s.name}</p>
        <ul className="mt-4 flex flex-wrap gap-2 text-caption font-semibold text-on-hero">
          <li className="rounded-pill bg-on-hero/15 px-3 py-1 backdrop-blur">UPI · {s.vpa}</li>
          <li className="rounded-pill bg-on-hero/15 px-3 py-1 backdrop-blur">Payee · {s.payee_name}</li>
          <li className="rounded-pill bg-on-hero/15 px-3 py-1 backdrop-blur">Cash on delivery {s.cod_allowed ? "on" : "off"}</li>
          <li className="rounded-pill bg-on-hero/15 px-3 py-1 backdrop-blur">Reminder after {s.reminder_delay_hours} h</li>
          <li className="rounded-pill bg-on-hero/15 px-3 py-1 backdrop-blur">{s.bot_daily_cap} bot replies per buyer a day</li>
        </ul>
      </section>
      <div className="grid items-start gap-4 md:gap-6 lg:grid-cols-2">
        <Section i={0} icon={Store} title="Shop" fields={["name"]} toBody={(f) => ({ name: f.get("name") })}>
          {(err) => (
            <Field invalid={!!err("name")}>
              <FieldLabel>Shop name</FieldLabel>
              <Input name="name" defaultValue={s.name} required maxLength={200} className="h-11 md:h-8" />
              {err("name") ? <FieldError match>{err("name")}</FieldError> : <FieldDescription>Buyers see it on the payment page and in bot replies.</FieldDescription>}
            </Field>
          )}
        </Section>

        <Section i={1} icon={Wallet} title="Payments" fields={["vpa", "payee_name", "cod_allowed"]} toBody={(f) => ({ vpa: f.get("vpa"), payee_name: f.get("payee_name"), cod_allowed: f.has("cod_allowed") })}>
          {(err) => (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field invalid={!!err("vpa")}>
                  <FieldLabel>UPI ID</FieldLabel>
                  <Input name="vpa" defaultValue={s.vpa} required maxLength={100} autoCapitalize="none" spellCheck={false} placeholder="name@bank" className="h-11 md:h-8" />
                  {err("vpa") && <FieldError match>{err("vpa")}</FieldError>}
                </Field>
                <Field invalid={!!err("payee_name")}>
                  <FieldLabel>Payee name</FieldLabel>
                  <Input name="payee_name" defaultValue={s.payee_name} required maxLength={100} className="h-11 md:h-8" />
                  {err("payee_name") ? <FieldError match>{err("payee_name")}</FieldError> : <FieldDescription>Shown in the buyer's UPI app.</FieldDescription>}
                </Field>
              </div>
              <label className="flex min-h-11 items-start gap-3">
                <input type="checkbox" role="switch" name="cod_allowed" defaultChecked={s.cod_allowed} className="mt-0.5 size-5 accent-brand" />
                <span>
                  <span className="font-semibold text-heading">Cash on delivery</span>
                  <span className="block text-caption text-muted-foreground">The bot asks buyers whether they want to pay by UPI or cash.</span>
                </span>
              </label>
            </>
          )}
        </Section>

        <Section i={2} icon={Bot} title="Bot" fields={["reminder_delay_hours", "bot_daily_cap"]} toBody={(f) => ({ reminder_delay_hours: num(f.get("reminder_delay_hours")), bot_daily_cap: num(f.get("bot_daily_cap")) })}>
          {(err) => (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field invalid={!!err("reminder_delay_hours")}>
                <FieldLabel>Payment reminder after (hours)</FieldLabel>
                <Input name="reminder_delay_hours" type="number" inputMode="numeric" min={1} max={72} step={1} defaultValue={s.reminder_delay_hours} className="h-11 md:h-8" />
                {err("reminder_delay_hours") ? <FieldError match>{err("reminder_delay_hours")}</FieldError> : <FieldDescription>One reminder for unpaid UPI orders. 1 to 72.</FieldDescription>}
              </Field>
              <Field invalid={!!err("bot_daily_cap")}>
                <FieldLabel>Bot replies per buyer a day</FieldLabel>
                <Input name="bot_daily_cap" type="number" inputMode="numeric" min={1} max={200} step={1} defaultValue={s.bot_daily_cap} className="h-11 md:h-8" />
                {err("bot_daily_cap") ? <FieldError match>{err("bot_daily_cap")}</FieldError> : <FieldDescription>After that the chat is handed to you. 1 to 200.</FieldDescription>}
              </Field>
            </div>
          )}
        </Section>

        {/* Templates matter only to the official API, which needs them to message outside the 24 h window. */}
        {me?.channel.provider === "official" && (
          <Section
            i={3}
            icon={MessageSquareText}
            wide
            title="WhatsApp templates"
            fields={[]}
            description="Approved template names for order updates sent more than 24 h after the buyer's last message. Leave a name blank to skip that update."
            toBody={(f) => ({
              template_map: Object.fromEntries(
                EVENTS.flatMap(([ev]) => {
                  const name = String(f.get(`${ev}.name`)).trim();
                  return name ? [[ev, { name, language: String(f.get(`${ev}.language`)).trim() || "en" }]] : [];
                }),
              ),
            })}
          >
            {() => (
              <div className="grid grid-cols-[1fr_5rem] gap-x-3 gap-y-3 sm:grid-cols-[10rem_1fr_6rem] sm:items-center">
                <span className="hidden text-caption font-semibold text-muted-foreground sm:block">Update</span>
                <span className="hidden text-caption font-semibold text-muted-foreground sm:block">Template name</span>
                <span className="hidden text-caption font-semibold text-muted-foreground sm:block">Language</span>
                {EVENTS.map(([ev, label]) => (
                  <div key={ev} className="contents">
                    <span className="col-span-2 text-ui font-semibold text-heading sm:col-span-1 sm:font-normal">{label}</span>
                    <Input name={`${ev}.name`} aria-label={`${label} template name`} defaultValue={s.template_map[ev]?.name ?? ""} autoCapitalize="none" spellCheck={false} className="h-11 md:h-8" />
                    <Input name={`${ev}.language`} aria-label={`${label} language`} defaultValue={s.template_map[ev]?.language ?? "en"} autoCapitalize="none" spellCheck={false} className="h-11 md:h-8" />
                  </div>
                ))}
              </div>
            )}
          </Section>
        )}

        <section aria-labelledby="appearance-heading" className="rise flex flex-col gap-4 rounded-card border bg-card p-5 shadow-card" style={{ "--i": 4 } as CSSProperties}>
          <div>
            <h2 id="appearance-heading" className="flex items-center gap-2 text-lead text-heading"><Palette aria-hidden className="size-5 text-brand" /> Appearance</h2>
            <p className="text-ui text-muted-foreground">Applies to this device only.</p>
          </div>
          <ThemeToggle />
        </section>
      </div>
    </>
  );
}

/** One section, one form, one PATCH of just its own fields (§8: save per section). */
function Section({ i, icon: Icon, wide, title, description, fields, toBody, children }: {
  i: number;
  icon: LucideIcon;
  /** Spans both columns of the grid. */
  wide?: boolean;
  title: string;
  /** Fields this section shows inline; any other error appears under the section. */
  fields: string[];
  description?: string;
  toBody: (f: FormData) => Record<string, unknown>;
  children: (err: (field: string) => string | undefined) => ReactNode;
}) {
  const qc = useQueryClient();
  const [error, setError] = useState<ApiError | null>(null);
  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => call<S>("seller", "/api/tenant/settings", { method: "PATCH", json: body }),
    onMutate: () => setError(null),
    onSuccess: (r, body) => {
      qc.setQueryData(["settings"], r);
      if ("name" in body) qc.invalidateQueries({ queryKey: ["me"] }); // the header shows the shop name
      toast.success("Saved");
    },
    onError: (e) => {
      const err = e instanceof ApiError ? e : new ApiError(0, "Something went wrong. Try again.");
      setError(err);
      if (!err.field) toast.error(err.message);
    },
  });
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    save.mutate(toBody(new FormData(e.currentTarget)));
  }
  const err = (field: string) => (error?.field === field ? error.message : undefined);
  // e.g. template errors: field "template_map", or a pydantic loc ending in "name"/"language".
  const sectionErr = error?.field && !fields.includes(error.field) ? error.message : undefined;

  const id = useId();

  return (
    <section aria-labelledby={id} className={`rise flex flex-col rounded-card border bg-card shadow-card ${wide ? "lg:col-span-2" : ""}`} style={{ "--i": i } as CSSProperties}>
      <div className="px-5 pt-5">
        <h2 id={id} className="flex items-center gap-2 text-lead text-heading"><Icon aria-hidden className="size-5 text-brand" /> {title}</h2>
        {description && <p className="mt-1 text-ui text-muted-foreground">{description}</p>}
      </div>
      <form onSubmit={submit} className="flex flex-1 flex-col" noValidate>
        <div className="flex flex-1 flex-col gap-4 p-5">
          {children(err)}
          {sectionErr && <p role="alert" className="text-ui text-destructive">{sectionErr}</p>}
        </div>
        <div className="flex justify-end border-t px-5 py-3">
          <Button type="submit" className="h-11 max-md:w-full md:h-8" loading={save.isPending}>Save</Button>
        </div>
      </form>
    </section>
  );
}
