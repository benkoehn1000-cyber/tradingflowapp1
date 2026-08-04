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
  Gift,
} from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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
  adminListAdmins,
  adminAddAdminByEmail,
  adminRemoveAdmin,
  adminInfluencerStats,
  adminSetInfluencerCommission,
  adminListPurchases,
  adminRevealEmail,
  adminSetRole,
  adminGrowthStats,
  adminAuditLog,
  adminSeries,
  adminGrantFreePeriod,
} from "@/lib/admin.functions";

export const Route = createFileRoute("/_authenticated/admin")({
  component: AdminPage,
});

type Tab = "overview" | "users" | "payments" | "influencers" | "log";

function AdminPage() {
  const { t } = useTranslation();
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
        <p className="text-sm text-muted-foreground">{t("admin.noAccess")}</p>
        <button
          onClick={() => navigate({ to: "/dashboard" })}
          className="glass rounded-full px-5 py-2 text-sm"
        >
          {t("admin.back")}
        </button>
      </div>
    );
  }

  const tabs: { id: Tab; label: string; icon: typeof Users }[] = [
    { id: "overview", label: t("admin.tabOverview"), icon: Shield },
    { id: "users", label: t("admin.tabUsers"), icon: Users },
    { id: "payments", label: t("admin.tabPayments"), icon: CreditCard },
    { id: "influencers", label: t("admin.tabInfluencers"), icon: Megaphone },
    { id: "log", label: t("admin.tabLog"), icon: ScrollText },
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
        <h1 className="text-xl font-bold">{t("admin.title")}</h1>
      </div>

      <div className="mb-5 flex gap-1 overflow-x-auto rounded-2xl bg-secondary/40 p-1">
        {tabs.map((tb) => (
          <button
            key={tb.id}
            onClick={() => setTab(tb.id)}
            className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold transition ${
              tab === tb.id ? "bg-primary text-primary-foreground" : "text-muted-foreground"
            }`}
          >
            <tb.icon className="h-3.5 w-3.5" />
            {tb.label}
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

function AdminTrendChart({
  title,
  metric,
  format,
}: {
  title: string;
  metric: "cumulativeUsers" | "revenue";
  format?: (v: number) => string;
}) {
  const { t } = useTranslation();
  const [days, setDays] = useState(30);
  const fn = useServerFn(adminSeries);
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "series", days],
    queryFn: () => fn({ data: { days } }),
  });
  const rows = (data ?? []) as any[];
  const hasData = rows.some((r) => Number(r[metric]) > 0);
  const values = rows.map((r) => Number(r[metric]) || 0);
  const rawMax = values.length ? Math.max(...values) : 1;
  const rawMin = values.length ? Math.min(...values) : 0;
  const pad = Math.max(1, (rawMax - rawMin) * 0.1);
  const green = "oklch(0.78 0.18 155)";
  const fmt = format ?? ((v: number) => String(v));

  return (
    <div className="glass isolate overflow-hidden rounded-3xl p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {title}
        </p>
        <div className="flex gap-1 rounded-full bg-secondary/40 p-0.5">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                days === d ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              {d}D
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 h-32 overflow-visible">
        {isLoading ? null : !hasData ? (
          <div className="flex h-full items-center justify-center">
            <p className="text-[12px] font-medium text-muted-foreground">{t("admin.noChartData")}</p>
          </div>
        ) : (
          <div className="dashboard-chart-reveal h-full w-full overflow-visible">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={rows} margin={{ left: 10, right: 10, top: 12, bottom: 12 }}>
                <defs>
                  <linearGradient id={`adminFill-${metric}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={green} stopOpacity={0.45} />
                    <stop offset="100%" stopColor={green} stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="day" hide />
                <YAxis hide domain={[rawMin - pad, rawMax + pad]} />
                <Tooltip
                  cursor={{ stroke: "oklch(1 0 0 / 0.15)", strokeWidth: 1 }}
                  contentStyle={{
                    background: "oklch(0.15 0.008 240 / 0.95)",
                    border: "1px solid oklch(1 0 0 / 0.1)",
                    borderRadius: 10,
                    fontSize: 11,
                    padding: "6px 10px",
                  }}
                  labelFormatter={(d) =>
                    new Date(d as string).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                    })
                  }
                  formatter={(v: number) => [fmt(Number(v)), title]}
                />
                <Area
                  type="natural"
                  dataKey={metric}
                  stroke={green}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill={`url(#adminFill-${metric})`}
                  isAnimationActive={false}
                  dot={(props: { cx?: number; cy?: number; index?: number }) => {
                    const { cx, cy, index } = props;
                    if (cx == null || cy == null) return <g key={`d-${index}`} />;
                    return (
                      <circle
                        key={`d-${index}`}
                        cx={cx}
                        cy={cy}
                        r={rows.length > 40 ? 1.5 : 2.5}
                        fill={green}
                        fillOpacity={0.9}
                      />
                    );
                  }}
                  activeDot={{ r: 4.5, strokeWidth: 2, stroke: "oklch(0.15 0.008 240)" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}

function OverviewTab() {
  const { t } = useTranslation();
  const fn = useServerFn(adminStats);
  const growthFn = useServerFn(adminGrowthStats);
  const { data, isLoading } = useQuery({ queryKey: ["admin", "stats"], queryFn: () => fn({}) });
  const { data: g } = useQuery({ queryKey: ["admin", "growth"], queryFn: () => growthFn({}) });
  if (isLoading) return <Spinner />;
  const money = (c: number) => `$${(c / 100).toFixed(2)}`;
  return (
    <div className="animate-fade-in space-y-3">
      <PrivacyNotice text={t("admin.privacyOverview")} />
      <div className="grid grid-cols-2 gap-3">
        <Stat label={t("admin.users")} value={data?.users ?? 0} />
        <Stat label={t("admin.pro")} value={data?.pro ?? 0} />
        <Stat label={t("admin.purchases")} value={data?.purchases ?? 0} />
        <Stat label={t("admin.revenue")} value={money(data?.revenueCents ?? 0)} />
        <Stat label={t("admin.influencers")} value={data?.influencers ?? 0} />
        <Stat label={t("admin.tradesCount")} value={data?.trades ?? 0} />
      </div>

      <AdminTrendChart title={t("admin.chartUsers")} metric="cumulativeUsers" />

      <p className="px-1 pt-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {t("admin.growth")}
      </p>
      <div className="grid grid-cols-3 gap-2">
        <Stat label={t("admin.new7")} value={g?.newUsers7 ?? 0} />
        <Stat label={t("admin.new30")} value={g?.newUsers30 ?? 0} />
        <Stat label={t("admin.active7")} value={g?.activeUsers7 ?? 0} />
        <Stat label={t("admin.purchases30")} value={g?.purchases30 ?? 0} />
        <Stat label={t("admin.revenue30")} value={money(g?.revenue30Cents ?? 0)} />
        <Stat
          label={t("admin.proRate")}
          value={data?.users ? `${Math.round(((g?.activePro ?? 0) / data.users) * 100)}%` : "0%"}
        />
      </div>
    </div>
  );
}

function AuditTab() {
  const { t } = useTranslation();
  const fn = useServerFn(adminAuditLog);
  const { data, isLoading } = useQuery({ queryKey: ["admin", "audit"], queryFn: () => fn({}) });
  const labels: Record<string, string> = {
    reveal_email: t("admin.actionRevealEmail"),
    grant_pro: t("admin.actionGrantPro"),
    cancel_subscription: t("admin.actionCancelSubscription"),
    delete_user: t("admin.actionDeleteUser"),
    grant_role: t("admin.actionGrantRole"),
    revoke_role: t("admin.actionRevokeRole"),
  };
  if (isLoading) return <Spinner />;
  const rows = data ?? [];
  return (
    <div className="animate-fade-in space-y-3">
      <PrivacyNotice text={t("admin.privacyLog")} />
      {rows.length === 0 ? (
        <p className="mt-8 text-center text-xs text-muted-foreground">{t("admin.logEmpty")}</p>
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
  const { t } = useTranslation();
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
          placeholder={t("admin.searchPlaceholder")}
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
            <p className="mt-8 text-center text-xs text-muted-foreground">{t("admin.noUsers")}</p>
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
  const { t } = useTranslation();
  const qc = useQueryClient();
  const get = useServerFn(adminGetUser);
  const cancel = useServerFn(adminCancelSubscription);
  const grant = useServerFn(adminGrantPro);
  const grantFree = useServerFn(adminGrantFreePeriod);
  const del = useServerFn(adminDeleteUser);
  const reveal = useServerFn(adminRevealEmail);
  const setRole = useServerFn(adminSetRole);
  const [email, setEmail] = useState<string | null>(null);
  const [askReveal, setAskReveal] = useState(false);
  const [reason, setReason] = useState("");
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin", "user", userId],
    queryFn: () => get({ data: { userId } }),
    retry: false,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["admin"] });

  const cancelM = useMutation({
    mutationFn: () => cancel({ data: { userId } }),
    onSuccess: () => {
      toast.success(t("admin.toastSubCancelled"));
      invalidate();
    },
    onError: (e: any) => toast.error(e.message),
  });
  const grantM = useMutation({
    mutationFn: () => grant({ data: { userId } }),
    onSuccess: () => {
      toast.success(t("admin.toastProGranted"));
      invalidate();
    },
    onError: (e: any) => toast.error(e.message),
  });
  const grantFreeM = useMutation({
    mutationFn: (period: "month" | "year") => grantFree({ data: { userId, period } }),
    onSuccess: () => {
      toast.success(t("admin.toastFreeGranted"));
      invalidate();
    },
    onError: (e: any) => toast.error(e.message),
  });
  const delM = useMutation({
    mutationFn: () => del({ data: { userId } }),
    onSuccess: () => {
      toast.success(t("admin.toastAccountDeleted"));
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
      toast.success(t("admin.toastRoleUpdated"));
      invalidate();
    },
    onError: (e: any) => toast.error(e.message),
  });

  if (isLoading) return <Spinner />;
  if (isError)
    return (
      <div className="animate-fade-in space-y-3 py-8 text-center">
        <p className="text-sm text-muted-foreground">{t("admin.loadError")}</p>
        <p className="px-6 text-[11px] text-muted-foreground">{(error as any)?.message}</p>
        <button onClick={() => refetch()} className="glass rounded-full px-5 py-2 text-sm">
          {t("admin.retry")}
        </button>
        <button onClick={onBack} className="block w-full text-xs text-muted-foreground">
          {t("admin.backToList")}
        </button>
      </div>
    );
  const p: any = data?.profile ?? {};
  const roles: string[] = data?.roles ?? [];

  return (
    <div className="animate-fade-in space-y-3">
      <button onClick={onBack} className="text-xs text-muted-foreground">
        ← {t("admin.backToList")}
      </button>

      <div className="glass rounded-2xl p-4">
        <p className="mb-2 text-sm font-bold">{p.display_name ?? p.username ?? "User"}</p>
        <Row label={t("admin.id")} value={<code className="text-[11px]">{userId}</code>} />
        <Row label={t("admin.username")} value={p.username ?? "—"} />
        <Row
          label={t("admin.email")}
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
        <Row label={t("admin.confirmed")} value={data?.emailConfirmed ? t("admin.yes") : t("admin.no")} />
        <Row label={t("admin.loginVia")} value={data?.provider ?? "—"} />
        <Row label={t("admin.subscription")} value={p.subscription_tier ?? "free"} />
        {p.subscription_expires_at && (
          <Row
            label={t("admin.subExpires")}
            value={new Date(p.subscription_expires_at).toLocaleDateString()}
          />
        )}
        <Row label={t("admin.referralCode")} value={p.referral_code ?? "—"} />
        <Row label={t("admin.tradesCount")} value={data?.tradeCount ?? 0} />
        <Row label={t("admin.roles")} value={roles.length ? roles.join(", ") : "user"} />
        <Row
          label={t("admin.registered")}
          value={data?.createdAt ? new Date(data.createdAt).toLocaleDateString() : "—"}
        />
        <Row
          label={t("admin.lastLogin")}
          value={data?.lastSignInAt ? new Date(data.lastSignInAt).toLocaleString() : "—"}
        />
      </div>

      {askReveal && (
        <div className="glass space-y-2 rounded-2xl p-4">
          <p className="text-sm font-bold">{t("admin.revealTitle")}</p>
          <p className="text-[11px] text-muted-foreground">
            {t("admin.revealHint")}
          </p>
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t("admin.reasonPlaceholder")}
            className="h-11 w-full rounded-xl bg-secondary/50 px-3 text-sm outline-none"
          />
          <div className="flex gap-2">
            <button
              onClick={() => setAskReveal(false)}
              className="glass flex-1 rounded-xl py-2.5 text-sm"
            >
              {t("admin.cancel")}
            </button>
            <button
              disabled={reason.trim().length < 5 || revealM.isPending}
              onClick={() => revealM.mutate()}
              className="flex-1 rounded-xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-40"
            >
              {t("admin.show")}
            </button>
          </div>
        </div>
      )}

      <PrivacyNotice text={t("admin.privacyUser")} />

      <div className="glass rounded-2xl p-4">
        <p className="mb-2 text-sm font-bold">{t("admin.purchasesTitle")} ({data?.purchases?.length ?? 0})</p>
        {(data?.purchases ?? []).length === 0 ? (
          <p className="text-xs text-muted-foreground">{t("admin.noPurchases")}</p>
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
        <p className="text-sm font-bold">{t("admin.sessions")}</p>
        <p className="mb-2 text-[11px] text-muted-foreground">{t("admin.sessionsHint")}</p>
        {(data?.sessions ?? []).length === 0 ? (
          <p className="text-xs text-muted-foreground">{t("admin.noSessions")}</p>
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
          <ShieldCheck className="h-4 w-4 text-primary" /> {t("admin.rolesTitle")}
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
            <XCircle className="h-4 w-4" /> {t("admin.cancelSub")}
          </button>
        ) : (
          <button
            onClick={() => grantM.mutate()}
            className="glass flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-semibold"
          >
            <Crown className="h-4 w-4" /> {t("admin.grantPro")}
          </button>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => grantFreeM.mutate("month")}
            disabled={grantFreeM.isPending}
            className="glass flex items-center justify-center gap-2 rounded-2xl py-3 text-sm font-semibold disabled:opacity-50"
          >
            <Gift className="h-4 w-4" /> {t("admin.grantFreeMonth")}
          </button>
          <button
            onClick={() => grantFreeM.mutate("year")}
            disabled={grantFreeM.isPending}
            className="glass flex items-center justify-center gap-2 rounded-2xl py-3 text-sm font-semibold disabled:opacity-50"
          >
            <Gift className="h-4 w-4" /> {t("admin.grantFreeYear")}
          </button>
        </div>
        <button
          onClick={() => {
            if (confirm(t("admin.confirmDeleteAccount"))) delM.mutate();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-destructive/15 py-3 text-sm font-semibold text-destructive"
        >
          <Trash2 className="h-4 w-4" /> {t("admin.deleteAccount")}
        </button>
      </div>
    </div>
  );
}

function PaymentsTab() {
  const { t } = useTranslation();
  const fn = useServerFn(adminListPurchases);
  const { data, isLoading } = useQuery({ queryKey: ["admin", "purchases"], queryFn: () => fn({}) });
  if (isLoading) return <Spinner />;
  const rows = data ?? [];
  const total = rows.reduce((s: number, r: any) => s + (r.amount_cents ?? 0), 0);
  return (
    <div className="animate-fade-in space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Stat label={t("admin.purchases")} value={rows.length} />
        <Stat label={t("admin.revenue")} value={`$${(total / 100).toFixed(2)}`} />
      </div>
      <AdminTrendChart
        title={t("admin.chartRevenue")}
        metric="revenue"
        format={(v) => `$${v.toFixed(2)}`}
      />
      {rows.length === 0 ? (
        <p className="mt-8 text-center text-xs text-muted-foreground">{t("admin.noPurchasesYet")}</p>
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
  const { t } = useTranslation();
  const [section, setSection] = useState<"creators" | "admins">("creators");
  return (
    <div className="animate-fade-in space-y-3">
      <div className="glass flex gap-1 rounded-2xl p-1">
        {(["creators", "admins"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setSection(s)}
            className={`flex-1 rounded-xl py-2 text-xs font-semibold transition-colors ${
              section === s ? "bg-primary text-primary-foreground" : "text-muted-foreground"
            }`}
          >
            {s === "creators" ? t("admin.tabInfluencers") : t("admin.sectionAdmins")}
          </button>
        ))}
      </div>
      {section === "creators" ? <CreatorsSection /> : <AdminsSection />}
    </div>
  );
}

function AdminsSection() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const list = useServerFn(adminListAdmins);
  const add = useServerFn(adminAddAdminByEmail);
  const remove = useServerFn(adminRemoveAdmin);
  const [email, setEmail] = useState("");
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "admins"],
    queryFn: () => list({}),
  });

  const addM = useMutation({
    mutationFn: () => add({ data: { email: email.trim() } }),
    onSuccess: (res: any) => {
      setEmail("");
      setCreated(res?.password ? { email: res.email, password: res.password } : null);
      qc.invalidateQueries({ queryKey: ["admin"] });
      toast.success(t("admin.toastAdminAdded"));
    },
    onError: (e: any) => toast.error(e.message),
  });


  const delM = useMutation({
    mutationFn: (userId: string) => remove({ data: { userId } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin"] });
      toast.success(t("admin.toastAdminRemoved"));
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-3">
      <div className="glass rounded-2xl p-4">
        <p className="mb-2 text-sm font-bold">{t("admin.addAdmin")}</p>
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="email@example.com"
          type="email"
          className="mb-2 h-11 w-full rounded-xl bg-secondary/50 px-3 text-sm outline-none"
        />
        <p className="mb-3 text-[11px] text-muted-foreground">{t("admin.addAdminHint")}</p>
        <button
          disabled={!email.trim() || addM.isPending}
          onClick={() => addM.mutate()}
          className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-40"
        >
          {addM.isPending ? t("admin.creating") : t("admin.addAdminAction")}
        </button>
      </div>

      {created && (
        <div className="glass rounded-2xl p-4">
          <p className="mb-2 text-sm font-bold">{t("admin.credentials")}</p>
          <Row label={t("admin.email")} value={created.email} />
          <Row label={t("admin.password")} value={created.password} />
          <button
            onClick={() => {
              navigator.clipboard.writeText(`${created.email} / ${created.password}`);
              toast.success(t("admin.copied"));
            }}
            className="glass mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-2 text-xs"
          >
            <Copy className="h-3.5 w-3.5" /> {t("admin.copy")}
          </button>
        </div>
      )}



      {isLoading ? (
        <Spinner />
      ) : (
        <ul className="space-y-2">
          {(data ?? []).map((a: any) => (
            <li key={a.userId} className="glass flex items-center justify-between rounded-2xl p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">
                  {a.display_name ?? a.username ?? a.userId.slice(0, 8)}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {a.username ? `@${a.username} · ` : ""}
                  {t("admin.roleAdmin")}
                </p>
              </div>
              {!a.isSelf && (
                <button
                  onClick={() => {
                    if (confirm(t("admin.removeAdminConfirm"))) delM.mutate(a.userId);
                  }}
                  className="rounded-full bg-destructive/15 p-2 text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </li>
          ))}
          {(data ?? []).length === 0 && (
            <p className="mt-6 text-center text-xs text-muted-foreground">{t("admin.noAdmins")}</p>
          )}
        </ul>
      )}
    </div>
  );
}

function CreatorsSection() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [openId, setOpenId] = useState<string | null>(null);
  const list = useServerFn(adminListInfluencers);
  const create = useServerFn(adminCreateInfluencer);
  const del = useServerFn(adminDeleteInfluencer);
  const [mode, setMode] = useState<"new" | "existing">("new");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [created, setCreated] = useState<{
    email: string;
    password: string | null;
    code: string;
  } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "influencers"],
    queryFn: () => list({}),
  });

  const createM = useMutation({
    mutationFn: () =>
      create({ data: { username, mode, email: mode === "existing" ? email.trim() : undefined } }),
    onSuccess: (res: any) => {
      setCreated(res);
      setUsername("");
      setEmail("");
      qc.invalidateQueries({ queryKey: ["admin"] });
      toast.success(t("admin.toastInfluencerCreated"));
    },
    onError: (e: any) => toast.error(e.message),
  });

  const delM = useMutation({
    mutationFn: (vars: { id: string; deleteAccount: boolean }) => del({ data: vars }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin"] });
      toast.success(t("admin.toastDeleted"));
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-3">
      <div className="glass rounded-2xl p-4">
        <p className="mb-2 text-sm font-bold">{t("admin.createInfluencer")}</p>
        <div className="mb-3 flex gap-1 rounded-xl bg-secondary/40 p-1">
          {(["new", "existing"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`flex-1 rounded-lg py-2 text-[11px] font-semibold transition-colors ${
                mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              {m === "new" ? t("admin.modeNewAccount") : t("admin.modeExistingUser")}
            </button>
          ))}
        </div>
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="username"
          className="mb-2 h-11 w-full rounded-xl bg-secondary/50 px-3 text-sm outline-none"
        />
        {mode === "existing" && (
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="email@example.com"
            type="email"
            className="mb-2 h-11 w-full rounded-xl bg-secondary/50 px-3 text-sm outline-none"
          />
        )}
        <p className="mb-3 text-[11px] text-muted-foreground">
          {mode === "new"
            ? t("admin.emailHint", { name: username ? username.toLowerCase() : "username" })
            : t("admin.existingUserHint")}
        </p>
        <button
          disabled={
            !username.trim() || (mode === "existing" && !email.trim()) || createM.isPending
          }
          onClick={() => createM.mutate()}
          className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-40"
        >
          {createM.isPending
            ? t("admin.creating")
            : mode === "new"
              ? t("admin.createAccount")
              : t("admin.grantCreator")}
        </button>

      </div>

      {created && (
        <div className="glass rounded-2xl p-4">
          <p className="mb-2 text-sm font-bold">{t("admin.credentials")}</p>
          <Row label={t("admin.email")} value={created.email} />
          {created.password && <Row label={t("admin.password")} value={created.password} />}
          <Row label={t("admin.code")} value={created.code} />
          <button
            onClick={() => {
              navigator.clipboard.writeText(
                created.password ? `${created.email} / ${created.password}` : created.email,
              );
              toast.success(t("admin.copied"));
            }}
            className="glass mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-2 text-xs"
          >
            <Copy className="h-3.5 w-3.5" /> {t("admin.copy")}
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
                    if (confirm(t("admin.deleteInfluencerConfirm")))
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
              {t("admin.noInfluencers")}
            </p>
          )}
        </ul>
      )}
    </div>
  );
}

function InfluencerDetail({ id }: { id: string }) {
  const { t } = useTranslation();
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
      toast.success(t("admin.toastCommissionSaved"));
    },
    onError: (e: any) => toast.error(e.message),
  });

  if (isLoading || !data) return <div className="pt-3"><Spinner /></div>;

  const money = (c: number) => `$${(c / 100).toFixed(2)}`;

  return (
    <div className="mt-3 space-y-3 border-t border-border/60 pt-3">
      <div className="grid grid-cols-3 gap-2">
        <Stat label={t("admin.active")} value={data.activeUsers} />
        <Stat label={t("admin.inactive")} value={data.inactiveUsers} />
        <Stat label={t("admin.total")} value={data.totalUsers} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Stat label={t("admin.purchases")} value={data.purchases} />
        <Stat label={t("admin.revenue")} value={money(data.revenueCents)} />
        <Stat label={t("admin.payout")} value={money(data.payoutCents)} />
      </div>

      <div>
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {t("admin.commissionPerSale")}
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
            {t("admin.save")}
          </button>
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {t("admin.usersWithCode")}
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
                {u.subscription_tier === "pro" ? t("admin.active") : t("admin.inactive")}
              </span>
            </li>
          ))}
          {data.users.length === 0 && (
            <p className="text-xs text-muted-foreground">{t("admin.noUsersYet")}</p>
          )}
        </ul>
      </div>
    </div>
  );
}
