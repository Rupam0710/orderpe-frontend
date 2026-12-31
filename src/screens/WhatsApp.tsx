import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert, AlertDescription, Badge, Button, Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle, Field, FieldError, FieldLabel, Input, Skeleton, Stepper, toast,
} from "@stgai/nova-ui";
import { QrCode, ShieldCheck, Smartphone } from "lucide-react";
import { ApiError, call } from "../lib/api";
import { phone } from "../lib/format";
import type { Channel } from "../lib/types";
import { ErrorState, PageHeader } from "../components/ui";

type Connected = Channel & { qr?: string | null };
type Provider = "official" | "unofficial";

const STATUS: Record<Channel["status"], { label: string }> = {
  none: { label: "Not connected" },
  disconnected: { label: "Disconnected" },
  connecting: { label: "Connecting" },
  needs_qr: { label: "Needs a new scan" },
  connected: { label: "Connected" },
};

const errText = (e: unknown) =>
  e instanceof ApiError ? (e.status === 502 ? "WhatsApp gateway unavailable. Try again." : e.message) : "Something went wrong. Try again.";

/** Writes a channel response into the cache. The shell banner, dashboard and order links all depend on it. */
function useApply() {
  const qc = useQueryClient();
  return ({ qr, ...ch }: Connected) => {
    qc.setQueryData(["channel"], ch);
    if (qr) qc.setQueryData(["channel", "qr"], { qr, status: ch.status });
  };
}

export function WhatsApp() {
  const qc = useQueryClient();
  const apply = useApply();
  const q = useQuery({ queryKey: ["channel"], queryFn: () => call<Channel>("seller", "/api/channel") });
  const ch = q.data;
  const waiting = ch?.status === "connecting" || ch?.status === "needs_qr";
  const [official, setOfficial] = useState(false); // chose official and is entering credentials

  // §5: refresh is the only way to learn of a scan under the fake gateway, and it catches missed webhooks. Failures are non-fatal.
  useQuery({
    queryKey: ["channel", "refresh"],
    queryFn: async () => { const r = await call<Channel>("seller", "/api/channel/refresh", { method: "POST" }); apply(r); return r; },
    enabled: waiting,
    refetchInterval: 5_000,
    retry: false,
  });

  useEffect(() => {
    if (!ch) return;
    for (const key of [["me"], ["dashboard"], ["products"]]) qc.invalidateQueries({ queryKey: key });
    setOfficial(false);
  }, [ch?.status, ch?.phone]);

  if (q.isError) return <><PageHeader title="WhatsApp" /><ErrorState error={q.error} onRetry={() => q.refetch()} /></>;
  if (!ch) return <><PageHeader title="WhatsApp" /><Skeleton className="bg-skel-base mb-4 h-36 rounded-card" /><Skeleton className="bg-skel-base h-64 rounded-card" /></>;

  const active = ch.status === "connected" ? 2 : waiting || official ? 1 : 0;
  const s = STATUS[ch.status];

  return (
    <>
      <PageHeader title="WhatsApp" />
      <section aria-label="Connection status" className="bg-hero relative isolate mb-4 overflow-hidden rounded-card p-5 shadow-card md:mb-6 md:p-6">
        <span aria-hidden className="bloom -right-16 -top-24 -z-10 size-64 bg-hero-bloom-cool opacity-70" />
        <span aria-hidden className="bloom -bottom-28 left-1/4 -z-10 size-56 bg-hero-bloom-warm opacity-40" />
        <div className="flex items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-on-hero/15 backdrop-blur" aria-hidden>
            <Smartphone className="size-7" />
          </span>
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-ui font-semibold text-on-hero">
              <span className={`live-dot size-2.5 ${ch.status === "connected" ? "bg-ok-text" : waiting ? "bg-warn-text" : "bg-on-hero"}`} aria-hidden />
              {s.label}
            </p>
            <p className="truncate font-display text-2xl font-bold text-on-hero md:text-3xl">
              {ch.status === "connected" ? (ch.phone ? phone(ch.phone) : "Number not known yet") : ch.status === "needs_qr" ? "Scan to reconnect" : waiting ? "Finishing the link" : "Connect your shop's number"}
            </p>
            <p className="text-ui text-on-hero">
              {ch.status === "connected"
                ? ch.provider === "official" ? "WhatsApp Cloud API (official)" : "Linked phone (unofficial)"
                : "The bot replies to buyers and sends order updates from this number."}
            </p>
          </div>
        </div>
      </section>
      <div className="flex flex-col gap-4 md:gap-6">
        <div className="rise rounded-card border bg-card p-4 shadow-card md:p-5">
        <Stepper
          label="Connect WhatsApp"
          active={active}
          labelPlacement="below"
          steps={[
            { id: "choose", label: "Choose" },
            { id: "connect", label: ch.provider === "official" || official ? "Enter API details" : "Scan QR code" },
            { id: "done", label: "Connected" },
          ]}
        />
        </div>
        <div className="rise flex flex-col gap-4 rounded-card border bg-card p-5 shadow-card md:p-6" style={{ "--i": 1 } as CSSProperties}>
          {ch.status === "connected" ? (
            <ConnectedStep ch={ch} />
          ) : waiting ? (
            <WaitingStep ch={ch} />
          ) : official ? (
            <CredentialsStep onBack={() => setOfficial(false)} />
          ) : (
            <ChooseStep ch={ch} onOfficial={() => setOfficial(true)} />
          )}
        </div>
      </div>
    </>
  );
}

function useConnect(onFieldError: (field: string, message: string) => void) {
  const qc = useQueryClient();
  const apply = useApply();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => call<Connected>("seller", "/api/channel/connect", { method: "POST", json: body }),
    onSuccess: apply,
    onError: (e) => {
      if (e instanceof ApiError && e.field) return onFieldError(e.field, e.message);
      toast.error(errText(e));
      if (e instanceof ApiError && e.status === 409) qc.invalidateQueries({ queryKey: ["channel"] }); // someone else connected it
    },
  });
}

function ChooseStep({ ch, onOfficial }: { ch: Channel; onOfficial: () => void }) {
  const [provider, setProvider] = useState<Provider>("official");
  const [error, setError] = useState<string>();
  const connect = useConnect((field) => field === "accept_ban_risk" && setError("Tick the box to accept the risk."));

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (provider === "official") return onOfficial();
    const accepted = new FormData(e.currentTarget).has("accept");
    if (!accepted) return setError("Tick the box to accept the risk.");
    setError(undefined);
    connect.mutate({ provider, accept_ban_risk: true });
  }

  const option = (id: Provider, Icon: typeof ShieldCheck, title: string, tag: string, text: string) => (
    <label className="lift flex cursor-pointer flex-col gap-3 rounded-card border p-4 has-[:checked]:border-brand has-[:checked]:bg-chip-bg">
      <span className="flex items-center justify-between gap-3">
        <Icon aria-hidden className="size-6 text-brand" />
        <input type="radio" name="provider" value={id} checked={provider === id} onChange={() => { setProvider(id); setError(undefined); }} className="size-5 accent-brand" />
      </span>
      <span>
        <span className="block font-semibold text-heading">{title}</span>
        <Badge variant={id === "official" ? "success" : "warning"} className="mt-1">{tag}</Badge>
        <span className="mt-2 block text-ui text-muted-foreground">{text}</span>
      </span>
    </label>
  );

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <div>
        <h2 className="text-lead text-heading">How should OrderPe connect to your WhatsApp?</h2>
        <p className="text-ui text-muted-foreground">The bot replies to buyers and sends order updates from this number.</p>
      </div>
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="sr-only">Connection</legend>
        {option("official", ShieldCheck, "WhatsApp Cloud API (official)", "No ban risk", "Needs a Meta business account and API details. No ban risk, and with approved templates it can send order updates after the 24 h reply window.")}
        {option("unofficial", QrCode, "Link the shop's phone (unofficial)", "Ready in a minute", "Scan a QR code, like WhatsApp Web. Ready in a minute, but the number can be banned.")}
      </fieldset>
      {provider === "unofficial" && (
        <>
          {ch.ban_risk_notice && <Alert variant="warning"><AlertDescription>{ch.ban_risk_notice}</AlertDescription></Alert>}
          <Field invalid={!!error}>
            <label className="flex min-h-11 items-start gap-3">
              <input type="checkbox" name="accept" className="mt-0.5 size-5 accent-brand" onChange={() => setError(undefined)} />
              <span className="text-heading">I understand the number can be banned</span>
            </label>
            {error && <FieldError match>{error}</FieldError>}
          </Field>
        </>
      )}
      <Button type="submit" className="h-11 self-start md:h-8" loading={connect.isPending}>
        {provider === "official" ? "Continue" : "Show QR code"}
      </Button>
    </form>
  );
}

function CredentialsStep({ onBack }: { onBack: () => void }) {
  const [error, setError] = useState<string>();
  const connect = useConnect((_field, message) => setError(message));

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = Object.fromEntries(["phone_number_id", "access_token", "waba_id"].map((k) => [k, String(f.get(k)).trim()]));
    if (Object.values(body).some((v) => !v)) return setError("Fill in all three.");
    setError(undefined);
    connect.mutate({ provider: "official", ...body });
  }

  const input = (name: string, label: string, secret = false) => (
    <Field invalid={!!error}>
      <FieldLabel>{label}</FieldLabel>
      <Input name={name} type={secret ? "password" : "text"} autoComplete="off" spellCheck={false} autoCapitalize="none" className="h-11 md:h-8" />
    </Field>
  );

  return (
    <form onSubmit={submit} className="flex max-w-xl flex-col gap-4" noValidate>
      <div>
        <h2 className="text-lead text-heading">Enter your Cloud API details</h2>
        <p className="text-ui text-muted-foreground">Find them in Meta's WhatsApp Manager, under API setup. OrderPe checks them with Meta before saving.</p>
      </div>
      {input("phone_number_id", "Phone number ID")}
      {input("waba_id", "WhatsApp Business account ID")}
      {input("access_token", "Access token", true)}
      {error ? <p role="alert" className="text-ui text-destructive">{error}</p> : <p className="text-caption text-muted-foreground">Use a permanent (system user) token, not the 24 h test token.</p>}
      <div className="flex gap-2">
        <Button type="button" variant="outline" className="h-11 md:h-8" onClick={onBack}>Back</Button>
        <Button type="submit" className="h-11 md:h-8" loading={connect.isPending}>Connect</Button>
      </div>
    </form>
  );
}

function WaitingStep({ ch }: { ch: Channel }) {
  const qr = useQuery({
    queryKey: ["channel", "qr"],
    queryFn: () => call<{ qr: string | null; status: Channel["status"] }>("seller", "/api/channel/qr"),
    enabled: ch.provider === "unofficial",
    refetchInterval: 20_000, // the gateway rotates the code about every 20 s (§5)
    staleTime: 15_000,
    retry: false,
  });

  return (
    <>
      {ch.status === "needs_qr" && (
        <Alert variant="warning"><AlertDescription>WhatsApp signed this number out. Scan the new code to reconnect.</AlertDescription></Alert>
      )}
      {ch.provider === "unofficial" ? (
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          {qr.isError && !qr.data?.qr ? (
            <div className="flex size-64 shrink-0 flex-col items-center justify-center gap-2 self-center rounded-card border p-3 text-center text-ui text-muted-foreground sm:self-start">
              {errText(qr.error)}
              <Button variant="outline" className="h-11 md:h-8" onClick={() => qr.refetch()}>Try again</Button>
            </div>
          ) : (
            // Gradient frame outside; white inside in both themes: scanners need dark modules on a light quiet zone.
            <div className="bg-hero shrink-0 self-center rounded-card p-1.5 shadow-card sm:self-start">
              <div className="flex size-64 items-center justify-center rounded-card-sm bg-white p-3">
                {qr.data?.qr ? <img src={qr.data.qr} alt="QR code to link WhatsApp" className="size-full" /> : <Skeleton className="size-full" />}
              </div>
            </div>
          )}
          <div className="flex flex-col gap-3">
            <h2 className="text-lead text-heading">Scan with the shop's phone</h2>
            <p className="flex items-center gap-2 text-ui font-semibold text-heading">
              <span className="live-dot size-2 bg-warn-text" aria-hidden /> Waiting for the scan
            </p>
            <ol className="list-decimal space-y-1 pl-5 text-ui text-heading">
              <li>Open WhatsApp on the phone that has the shop's number.</li>
              <li>Tap Menu or Settings, then Linked devices.</li>
              <li>Tap Link a device and point the phone at this code.</li>
            </ol>
            <p className="text-ui text-muted-foreground">The code changes every 20 seconds. This page moves on by itself once the phone is linked.</p>
          </div>
        </div>
      ) : (
        <p className="text-heading">Connecting to the Cloud API… This page updates by itself.</p>
      )}
      <DisconnectButton ch={ch} label="Cancel and start over" />
    </>
  );
}

function ConnectedStep({ ch }: { ch: Channel }) {
  return (
    <>
      <dl className="grid gap-4 sm:grid-cols-3">
        <div>
          <dt className="text-caption font-semibold uppercase tracking-eyebrow-wide text-section-label">Number</dt>
          <dd className="mt-1 font-display text-lead font-bold text-heading">{ch.phone ? phone(ch.phone) : "Not known yet"}</dd>
          {!ch.phone && <dd className="text-ui text-muted-foreground">It appears once WhatsApp reports it. Order links need it.</dd>}
        </div>
        <div>
          <dt className="text-caption font-semibold uppercase tracking-eyebrow-wide text-section-label">Connection</dt>
          <dd className="mt-1 font-semibold text-heading">{ch.provider === "official" ? "WhatsApp Cloud API (official)" : "Linked phone (unofficial)"}</dd>
        </div>
        <div>
          <dt className="text-caption font-semibold uppercase tracking-eyebrow-wide text-section-label">Bot</dt>
          <dd className="mt-1"><Badge variant="success">Replying to buyers</Badge></dd>
        </div>
      </dl>
      {ch.ban_risk_notice && <Alert variant="warning"><AlertDescription>{ch.ban_risk_notice}</AlertDescription></Alert>}
      <DisconnectButton ch={ch} label="Disconnect" confirm />
    </>
  );
}

function DisconnectButton({ ch, label, confirm }: { ch: Channel; label: string; confirm?: boolean }) {
  const apply = useApply();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const disconnect = useMutation({
    mutationFn: () => call<Channel>("seller", "/api/channel/disconnect", { method: "POST" }),
    onSuccess: (r) => { apply(r); qc.removeQueries({ queryKey: ["channel", "qr"] }); setOpen(false); if (confirm) toast.success("WhatsApp disconnected"); },
    onError: (e) => { toast.error(errText(e)); qc.invalidateQueries({ queryKey: ["channel"] }); },
  });
  const button = (
    <Button variant={confirm ? "outline" : "ghost"} className="h-11 self-start text-destructive md:h-8" disabled={disconnect.isPending}
      onClick={() => (confirm ? setOpen(true) : disconnect.mutate())}>
      {label}
    </Button>
  );
  if (!confirm) return button;
  return (
    <>
      {button}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Disconnect {ch.phone ? phone(ch.phone) : "WhatsApp"}?</DialogTitle>
            <DialogDescription>
              The bot stops replying and buyers get no order updates until you connect again. Chats, contacts and orders stay.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" className="h-11 md:h-8" />}>Stay connected</DialogClose>
            <Button variant="destructive" className="h-11 md:h-8" loading={disconnect.isPending} onClick={() => disconnect.mutate()}>Disconnect</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
