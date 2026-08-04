import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  Loader2,
  Search,
  Shield,
  Users,
  CreditCard,
  Megaphone,
  Trash2,
  Copy,
  Crown,
  XCircle,
  Lock,
  Eye,
  ScrollText,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  amIAdmin,
  adminStats,
  adminSearchUsers,
  adminGetUser,
  adminCancelSubscription,
  adminGrantPro,
  adminDeleteUser,
  adminListInfluencers,
  adminCreateInfluencer,
  adminDeleteInfluencer,
  adminInfluencerStats,
  adminSetInfluencerCommission,
  adminListPurchases,
  adminRevealEmail,
  adminSetRole,
  adminGrowthStats,
  adminAuditLog,
} from "@/lib/admin.functions";

export const Route = createFileRoute("/_authenticated/admin")({
  component: AdminPage,
});

type Tab = "overview" | "users" | "payments" | "influencers" | "log";

function AdminPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("overview");
  const checkAdmin = useServerFn(amIAdmin);
  const { data, isLoading } = useQuery({ queryKey: ["admin", "me"], queryFn: () => checkAdmin({}) });

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!data?.isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
        <Shield className="h-8 w-8 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Kein Zugriff auf den Admin-Bereich.</p>
        <button
          onClick={() => navigate({ to: "/dashboard" })}
          className="glass rounded-full px-5 py-2 text-sm"
        >
          Zurück
        </button>
      </div>
    );
  }

  const tabs: { id: Tab; label: string; icon: typeof Users }[] = [
    { id: "overview", label: "Übersicht", icon: Shield },
    { id: "users", label: "User", icon: Users },
    { id: "payments", label: "Pay", icon: CreditCard },
    { id: "influencers", label: "Influencer", icon: Megaphone },
    { id: "log", label: "Log", icon: ScrollText },
  ];

  return (
    <div className="min-h-screen px-5 pt-14 pb-32">
      <div className="mb-4 flex items-center gap-3">
        <button
          onClick={() => navigate({ to: "/dashboard" })}
          className="glass flex h-9 w-9 items-center justify-center rounded-full"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-xl font-bold">Admin</h1>
      </div>

      <div className="mb-5 flex gap-1 overflow-x-auto rounded-2xl bg-secondary/40 p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold transition ${
              tab === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground"
            }`}
          >
            <t.icon className="h-3.5 w-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && <OverviewTab />}
      {tab === "users" && <UsersTab />}
      {tab === "payments" && <PaymentsTab />}
      {tab === "influencers" && <InfluencersTab />}
      {tab === "log" && <AuditTab />}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="glass rounded-2xl p-4">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 truncate text-xl font-bold">{value}</p>
    </div>
  );
}

function PrivacyNotice({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-2 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-3 py-2.5 text-[11px] leading-relaxed text-amber-300">
      <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{text}</span>
    </div>
  );
}

function OverviewTab() {
  const fn = useServerFn(adminStats);
  const growthFn = useServerFn(adminGrowthStats);
  const { data, isLoading } = useQuery({ queryKey: ["admin", "stats"], queryFn: () => fn({}) });
  const { data: g } = useQuery({ queryKey: ["admin", "growth"], queryFn: () => growthFn({}) });
  if (isLoading) return <Spinner />;
  const money = (c: number) => `$${(c / 100).toFixed(2)}`;
  return (
    <div className="animate-fade-in space-y-3">
      <PrivacyNotice text="Datenschutz: Der Admin-Bereich zeigt nur Konto- und Zahlungs-Metadaten. Trades, Notizen, Ziele, Checklisten, Bilder und Chatnachrichten der User sind hier bewusst nicht einsehbar." />
      <div className="grid grid-cols-2 gap-3">
        <Stat label="User" value={data?.users ?? 0} />
        <Stat label="Pro" value={data?.pro ?? 0} />
        <Stat label="Käufe" value={data?.purchases ?? 0} />
        <Stat label="Umsatz" value={money(data?.revenueCents ?? 0)} />
        <Stat label="Influencer" value={data?.influencers ?? 0} />
        <Stat label="Trades (Anzahl)" value={data?.trades ?? 0} />
      </div>
      <p className="px-1 pt-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        Wachstum
      </p>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Neu 7T" value={g?.newUsers7 ?? 0} />
        <Stat label="Neu 30T" value={g?.newUsers30 ?? 0} />
        <Stat label="Aktiv 7T" value={g?.activeUsers7 ?? 0} />
        <Stat label="Käufe 30T" value={g?.purchases30 ?? 0} />
        <Stat label="Umsatz 30T" value={money(g?.revenue30Cents ?? 0)} />
        <Stat
          label="Pro-Quote"
          value={
            data?.users ? `${Math.round(((g?.activePro ?? 0) / data.users) * 100)}%` : "0%"
          }
        />
      </div>
    </div>
  );
}

function AuditTab() {
  const fn = useServerFn(adminAuditLog);
  const { data, isLoading } = useQuery({ queryKey: ["admin", "audit"], queryFn: () => fn({}) });
  const labels: Record<string, string> = {
    reveal_email: "E-Mail angezeigt",
    grant_pro: "Pro aktiviert",
    cancel_subscription: "Abo gekündigt",
    delete_user: "Account gelöscht",
    grant_role: "Rolle vergeben",
    revoke_role: "Rolle entzogen",
  };
  if (isLoading) return <Spinner />;
  const rows = data ?? [];
  return (
    <div className="animate-fade-in space-y-3">
      <PrivacyNotice text="Jede sensible Admin-Aktion wird hier revisionssicher protokolliert (wer, wann, bei wem, warum). Einträge können nicht bearbeitet oder gelöscht werden." />
      {rows.length === 0 ? (
        <p className="mt-8 text-center text-xs text-muted-foreground">Noch keine Einträge</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((r: any) => (
            <li key={r.id} className="glass rounded-2xl p-3">
              <div className="flex items-center justify-between gap-2 text-sm font-semibold">
                <span className="truncate">{labels[r.action] ?? r.action}</span>
                <span className="shrink-0 text-[11px] font-normal text-muted-foreground">
                  {new Date(r.created_at).toLocaleString()}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {r.adminName}
                {r.targetName ? ` → @${r.targetName}` : ""}
                {r.metadata?.role ? ` · ${r.metadata.role}` : ""}
              </p>
              {r.reason && <p className="mt-1 text-xs italic text-muted-foreground">„{r.reason}"</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Spinner() {
  return (
    <div className="flex justify-center py-10">
      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
    </div>
  );
}

function UsersTab() {
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const search = useServerFn(adminSearchUsers);
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "users", q],
    queryFn: () => search({ data: { q } }),
  });

  if (selected) return <UserDetail userId={selected} onBack={() => setSelected(null)} />;

  return (
    <div className="animate-fade-in">
      <div className="glass mb-4 flex items-center rounded-2xl px-4">
        <Search className="h-4 w-4 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Username, Name oder ID"
          className="ml-3 h-11 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>
      {isLoading ? (
        <Spinner />
      ) : (
        <ul className="space-y-2">
          {(data ?? []).map((u: any) => (
            <li key={u.id}>
              <button
                onClick={() => setSelected(u.id)}
                className="glass flex w-full items-center gap-3 rounded-2xl p-3 text-left transition active:scale-[0.98]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-sm font-semibold">
                  {(u.display_name ?? u.username ?? "?").charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {u.display_name ?? u.username ?? "User"}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    @{u.username ?? "—"} · {u.subscription_tier}
                  </p>
                </div>
                {u.subscription_tier === "pro" && <Crown className="h-4 w-4 text-primary" />}
              </button>
            </li>
          ))}
          {(data ?? []).length === 0 && (
            <p className="mt-8 text-center text-xs text-muted-foreground">Keine User gefunden</p>
          )}
        </ul>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="max-w-[60%] break-all text-right font-medium">{value}</span>
    </div>
  );
}

function UserDetail({ userId, onBack }: { userId: string; onBack: () => void }) {
  const qc = useQueryClient();
  const get = useServerFn(adminGetUser);
  const cancel = useServerFn(adminCancelSubscription);
  const grant = useServerFn(adminGrantPro);
  const del = useServerFn(adminDeleteUser);
  const reveal = useServerFn(adminRevealEmail);
  const setRole = useServerFn(adminSetRole);
  const [email, setEmail] = useState<string | null>(null);
  const [askReveal, setAskReveal] = useState(false);
  const [reason, setReason] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "user", userId],
    queryFn: () => get({ data: { userId } }),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["admin"] });

  const cancelM = useMutation({
    mutationFn: () => cancel({ data: { userId } }),
    onSuccess: () => {
      toast.success("Abo gekündigt");
      invalidate();
    },
    onError: (e: any) => toast.error(e.message),
  });
  const grantM = useMutation({
    mutationFn: () => grant({ data: { userId } }),
    onSuccess: () => {
      toast.success("Pro aktiviert");
      invalidate();
    },
    onError: (e: any) => toast.error(e.message),
  });
  const delM = useMutation({
    mutationFn: () => del({ data: { userId } }),
    onSuccess: () => {
      toast.success("Account gelöscht");
      invalidate();
      onBack();
    },
    onError: (e: any) => toast.error(e.message),
  });

  const revealM = useMutation({
    mutationFn: () => reveal({ data: { userId, reason } }),
    onSuccess: (res: any) => {
      setEmail(res.email);
      setAskReveal(false);
      setReason("");
      qc.invalidateQueries({ queryKey: ["admin", "audit"] });
    },
    onError: (e: any) => toast.error(e.message),
  });
  const roleM = useMutation({
    mutationFn: (vars: { role: "admin" | "moderator"; enabled: boolean }) =>
      setRole({ data: { userId, ...vars } }),
    onSuccess: () => {
      toast.success("Rolle aktualisiert");
      invalidate();
    },
    onError: (e: any) => toast.error(e.message),
  });

  if (isLoading) return <Spinner />;
  const p: any = data?.profile ?? {};
  const roles: string[] = data?.roles ?? [];

  return (
    <div className="animate-fade-in space-y-3">
      <button onClick={onBack} className="text-xs text-muted-foreground">
        ← Zurück zur Liste
      </button>

      <div className="glass rounded-2xl p-4">
        <p className="mb-2 text-sm font-bold">{p.display_name ?? p.username ?? "User"}</p>
        <Row label="ID" value={<code className="text-[11px]">{userId}</code>} />
        <Row label="Username" value={p.username ?? "—"} />
        <Row
          label="E-Mail"
          value={
            email ? (
              <span className="text-[12px]">{email}</span>
            ) : (
              <button
                onClick={() => setAskReveal(true)}
                className="inline-flex items-center gap-1 text-[12px] text-primary"
              >
                {data?.emailMasked ?? "—"} <Eye className="h-3 w-3" />
              </button>
            )
          }
        />
        <Row label="Bestätigt" value={data?.emailConfirmed ? "Ja" : "Nein"} />
        <Row label="Login via" value={data?.provider ?? "—"} />
        <Row label="Abo" value={p.subscription_tier ?? "free"} />
        <Row label="Influencer-Code" value={p.referral_code ?? "—"} />
        <Row label="Trades (nur Anzahl)" value={data?.tradeCount ?? 0} />
        <Row label="Rollen" value={roles.length ? roles.join(", ") : "user"} />
        <Row
          label="Registriert"
          value={data?.createdAt ? new Date(data.createdAt).toLocaleDateString() : "—"}
        />
        <Row
          label="Letzter Login"
          value={data?.lastSignInAt ? new Date(data.lastSignInAt).toLocaleString() : "—"}
        />
      </div>

      {askReveal && (
        <div className="glass space-y-2 rounded-2xl p-4">
          <p className="text-sm font-bold">E-Mail anzeigen</p>
          <p className="text-[11px] text-muted-foreground">
            Kontaktdaten sind personenbezogen. Bitte gib einen Grund an – er wird im Admin-Log
            gespeichert.
          </p>
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="z. B. Support-Anfrage #123"
            className="h-11 w-full rounded-xl bg-secondary/50 px-3 text-sm outline-none"
          />
          <div className="flex gap-2">
            <button
              onClick={() => setAskReveal(false)}
              className="glass flex-1 rounded-xl py-2.5 text-sm"
            >
              Abbrechen
            </button>
            <button
              disabled={reason.trim().length < 5 || revealM.isPending}
              onClick={() => revealM.mutate()}
              className="flex-1 rounded-xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-40"
            >
              Anzeigen
            </button>
          </div>
        </div>
      )}

      <PrivacyNotice text="Inhalte dieses Users (Trades, Notizen, Ziele, Checklisten, Chats) sind für Admins nicht abrufbar – hier siehst du nur Konto-, Abo- und Zahlungsdaten." />

      <div className="glass rounded-2xl p-4">
        <p className="mb-2 text-sm font-bold">Käufe ({data?.purchases?.length ?? 0})</p>
        {(data?.purchases ?? []).length === 0 ? (
          <p className="text-xs text-muted-foreground">Keine Käufe</p>
        ) : (
          (data?.purchases ?? []).map((pu: any) => (
            <Row
              key={pu.id}
              label={new Date(pu.created_at).toLocaleDateString()}
              value={`${(pu.amount_cents / 100).toFixed(2)} ${pu.currency} · ${pu.product}${
                pu.influencer_code ? ` · ${pu.influencer_code}` : ""
              }`}
            />
          ))
        )}
      </div>

      <div className="glass rounded-2xl p-4">
        <p className="text-sm font-bold">Letzte Sitzungen</p>
        <p className="mb-2 text-[11px] text-muted-foreground">IP-Adressen gekürzt gespeichert</p>
        {(data?.sessions ?? []).length === 0 ? (
          <p className="text-xs text-muted-foreground">Keine aktiven Sitzungen</p>
        ) : (
          (data?.sessions ?? []).slice(0, 8).map((s: any) => (
            <Row
              key={s.id}
              label={new Date(s.updated_at).toLocaleString()}
              value={<span className="text-[11px]">{s.ip ?? "—"}</span>}
            />
          ))
        )}
      </div>

      <div className="glass rounded-2xl p-4">
        <p className="mb-2 flex items-center gap-1.5 text-sm font-bold">
          <ShieldCheck className="h-4 w-4 text-primary" /> Rollen
        </p>
        <div className="flex gap-2">
          {(["moderator", "admin"] as const).map((r) => {
            const on = roles.includes(r);
            return (
              <button
                key={r}
                onClick={() => roleM.mutate({ role: r, enabled: !on })}
                className={`flex-1 rounded-xl py-2.5 text-xs font-semibold capitalize transition ${
                  on ? "bg-primary text-primary-foreground" : "bg-secondary/60 text-muted-foreground"
                }`}
              >
                {r}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        {p.subscription_tier === "pro" ? (
          <button
            onClick={() => cancelM.mutate()}
            className="glass flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-semibold"
          >
            <XCircle className="h-4 w-4" /> Abo kündigen
          </button>
        ) : (
          <button
            onClick={() => grantM.mutate()}
            className="glass flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-semibold"
          >
            <Crown className="h-4 w-4" /> Pro aktivieren
          </button>
        )}
        <button
          onClick={() => {
            if (confirm("Account wirklich unwiderruflich löschen?")) delM.mutate();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-destructive/15 py-3 text-sm font-semibold text-destructive"
        >
          <Trash2 className="h-4 w-4" /> Account löschen
        </button>
      </div>
    </div>
  );
}

function PaymentsTab() {
  const fn = useServerFn(adminListPurchases);
  const { data, isLoading } = useQuery({ queryKey: ["admin", "purchases"], queryFn: () => fn({}) });
  if (isLoading) return <Spinner />;
  const rows = data ?? [];
  const total = rows.reduce((s: number, r: any) => s + (r.amount_cents ?? 0), 0);
  return (
    <div className="animate-fade-in space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Käufe" value={rows.length} />
        <Stat label="Umsatz" value={`$${(total / 100).toFixed(2)}`} />
      </div>
      {rows.length === 0 ? (
        <p className="mt-8 text-center text-xs text-muted-foreground">Noch keine Käufe</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((r: any) => (
            <li key={r.id} className="glass rounded-2xl p-3">
              <div className="flex items-center justify-between text-sm font-semibold">
                <span className="truncate">{r.userName}</span>
                <span>
                  {(r.amount_cents / 100).toFixed(2)} {r.currency}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {new Date(r.created_at).toLocaleString()} · {r.product} · {r.status}
                {r.influencer_code ? ` · Code ${r.influencer_code}` : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function InfluencersTab() {
  const qc = useQueryClient();
  const [openId, setOpenId] = useState<string | null>(null);
  const list = useServerFn(adminListInfluencers);
  const create = useServerFn(adminCreateInfluencer);
  const del = useServerFn(adminDeleteInfluencer);
  const [username, setUsername] = useState("");
  const [created, setCreated] = useState<{ email: string; password: string; code: string } | null>(
    null,
  );

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "influencers"],
    queryFn: () => list({}),
  });

  const createM = useMutation({
    mutationFn: () => create({ data: { username } }),
    onSuccess: (res: any) => {
      setCreated(res);
      setUsername("");
      qc.invalidateQueries({ queryKey: ["admin"] });
      toast.success("Influencer-Account erstellt");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const delM = useMutation({
    mutationFn: (vars: { id: string; deleteAccount: boolean }) => del({ data: vars }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin"] });
      toast.success("Gelöscht");
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="animate-fade-in space-y-3">
      <div className="glass rounded-2xl p-4">
        <p className="mb-2 text-sm font-bold">Neuen Influencer-Account erstellen</p>
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="username"
          className="mb-2 h-11 w-full rounded-xl bg-secondary/50 px-3 text-sm outline-none"
        />
        <p className="mb-3 text-[11px] text-muted-foreground">
          E-Mail wird zu {username ? `${username.toLowerCase()}` : "username"}@tradingflow.store ·
          Pro ohne Abo
        </p>
        <button
          disabled={!username.trim() || createM.isPending}
          onClick={() => createM.mutate()}
          className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-40"
        >
          {createM.isPending ? "Erstelle…" : "Account erstellen"}
        </button>
      </div>

      {created && (
        <div className="glass rounded-2xl p-4">
          <p className="mb-2 text-sm font-bold">Zugangsdaten (nur jetzt sichtbar)</p>
          <Row label="E-Mail" value={created.email} />
          <Row label="Passwort" value={created.password} />
          <Row label="Code" value={created.code} />
          <button
            onClick={() => {
              navigator.clipboard.writeText(`${created.email} / ${created.password}`);
              toast.success("Kopiert");
            }}
            className="glass mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-2 text-xs"
          >
            <Copy className="h-3.5 w-3.5" /> Kopieren
          </button>
        </div>
      )}

      {isLoading ? (
        <Spinner />
      ) : (
        <ul className="space-y-2">
          {(data ?? []).map((i: any) => (
            <li key={i.id} className="glass rounded-2xl p-3">
              <div className="flex items-center justify-between">
                <div
                  className="min-w-0 flex-1 cursor-pointer"
                  onClick={() => setOpenId(openId === i.id ? null : i.id)}
                >
                  <p className="truncate text-sm font-semibold">@{i.username}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {i.email} · Code {i.code} · {Number(i.commission_percent ?? 0)}%
                  </p>
                </div>
                <button
                  onClick={() => {
                    if (confirm("Influencer + Account löschen?"))
                      delM.mutate({ id: i.id, deleteAccount: true });
                  }}
                  className="rounded-full bg-destructive/15 p-2 text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              {openId === i.id && <InfluencerDetail id={i.id} />}
            </li>
          ))}
          {(data ?? []).length === 0 && (
            <p className="mt-6 text-center text-xs text-muted-foreground">
              Noch keine Influencer-Accounts
            </p>
          )}
        </ul>
      )}
    </div>
  );
}

function InfluencerDetail({ id }: { id: string }) {
  const qc = useQueryClient();
  const stats = useServerFn(adminInfluencerStats);
  const setCommission = useServerFn(adminSetInfluencerCommission);
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "influencer", id],
    queryFn: () => stats({ data: { id } }),
  });
  const [percent, setPercent] = useState<string>("");

  const saveM = useMutation({
    mutationFn: () => setCommission({ data: { id, percent: Number(percent) } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin"] });
      toast.success("Provision gespeichert");
    },
    onError: (e: any) => toast.error(e.message),
  });

  if (isLoading || !data) return <div className="pt-3"><Spinner /></div>;

  const money = (c: number) => `$${(c / 100).toFixed(2)}`;

  return (
    <div className="mt-3 space-y-3 border-t border-border/60 pt-3">
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Aktiv" value={data.activeUsers} />
        <Stat label="Inaktiv" value={data.inactiveUsers} />
        <Stat label="Gesamt" value={data.totalUsers} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Käufe" value={data.purchases} />
        <Stat label="Umsatz" value={money(data.revenueCents)} />
        <Stat label="Auszahlung" value={money(data.payoutCents)} />
      </div>

      <div>
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Provision pro Verkauf
        </p>
        <div className="flex flex-wrap gap-1.5">
          {[5, 10, 15, 20, 25, 30].map((v) => (
            <button
              key={v}
              onClick={() => setPercent(String(v))}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                Number(percent || data.commissionPercent) === v
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary/60 text-muted-foreground"
              }`}
            >
              {v}%
            </button>
          ))}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <input
            type="number"
            min={0}
            max={100}
            value={percent === "" ? String(data.commissionPercent) : percent}
            onChange={(e) => setPercent(e.target.value)}
            className="h-10 w-24 rounded-xl bg-secondary/50 px-3 text-sm outline-none"
          />
          <button
            onClick={() => saveM.mutate()}
            disabled={saveM.isPending}
            className="flex-1 rounded-xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-40"
          >
            Speichern
          </button>
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          User mit diesem Code
        </p>
        <ul className="space-y-1">
          {data.users.map((u: any) => (
            <li key={u.id} className="flex items-center justify-between rounded-xl bg-secondary/30 px-3 py-2">
              <span className="truncate text-xs">@{u.username ?? u.id.slice(0, 8)}</span>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  u.subscription_tier === "pro"
                    ? "bg-success/15 text-success"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {u.subscription_tier === "pro" ? "Aktiv" : "Inaktiv"}
              </span>
            </li>
          ))}
          {data.users.length === 0 && (
            <p className="text-xs text-muted-foreground">Noch keine User</p>
          )}
        </ul>
      </div>
    </div>
  );
}
