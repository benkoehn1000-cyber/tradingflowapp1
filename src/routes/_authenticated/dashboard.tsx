import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  TrendingUp,
  TrendingDown,
  Target,
  Clock,
  Trophy,
  Search,
  Bell,
  ArrowUpRight,
  ArrowDownRight,
  Sparkles,
  FileText,
  Newspaper,
  Activity as ActivityIcon,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: DashboardPage,
});

type Trade = {
  id: string;
  title: string;
  asset: string | null;
  direction: string | null;
  entry: number | null;
  take_profit: number | null;
  pnl: number | null;
  rr: number | null;
  outcome: string | null;
  emotion: string | null;
  strategy: string | null;
  traded_at: string;
};

type Goal = {
  weekly_target: number | null;
  monthly_target: number | null;
  daily_target: number | null;
  consistency_streak: number | null;
};

type Range = "1W" | "1M" | "3M" | "1Y" | "ALL";

function DashboardPage() {
  const navigate = useNavigate();
  const [range, setRange] = useState<Range>("1M");

  const { data: profile } = useQuery({
    queryKey: ["profile", "me"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return null;
      const { data } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", u.user.id)
        .maybeSingle();
      return { email: u.user.email, display_name: data?.display_name ?? null };
    },
  });

  const { data: trades = [] } = useQuery({
    queryKey: ["trades", "all"],
    queryFn: async (): Promise<Trade[]> => {
      const { data } = await supabase
        .from("trades")
        .select(
          "id,title,asset,direction,entry,take_profit,pnl,rr,outcome,emotion,strategy,traded_at",
        )
        .order("traded_at", { ascending: true });
      return (data as Trade[]) ?? [];
    },
  });

  const { data: goals } = useQuery({
    queryKey: ["goals", "me"],
    queryFn: async (): Promise<Goal | null> => {
      const { data } = await supabase
        .from("goals")
        .select("weekly_target,monthly_target,daily_target,consistency_streak")
        .maybeSingle();
      return (data as Goal) ?? null;
    },
  });

  const firstName = useMemo(() => {
    const n = profile?.display_name ?? profile?.email?.split("@")[0] ?? "Trader";
    return n.charAt(0).toUpperCase() + n.slice(1);
  }, [profile]);

  const now = Date.now();
  const ms = {
    "1W": 7 * 86400_000,
    "1M": 30 * 86400_000,
    "3M": 90 * 86400_000,
    "1Y": 365 * 86400_000,
    ALL: Infinity,
  };

  const inRange = (iso: string) => now - new Date(iso).getTime() <= ms[range];

  // Equity curve
  const equity = useMemo(() => {
    let acc = 0;
    return trades
      .filter((t) => inRange(t.traded_at))
      .map((t) => {
        acc += Number(t.pnl) || 0;
        return { date: t.traded_at, value: Number(acc.toFixed(2)) };
      });
  }, [trades, range]);

  // Aggregates
  const total = trades.reduce((a, t) => a + (Number(t.pnl) || 0), 0);
  const wins = trades.filter((t) => t.outcome === "win").length;
  const losses = trades.filter((t) => t.outcome === "loss").length;
  const winrate = trades.length ? (wins / trades.length) * 100 : 0;
  const avgRR = trades.length
    ? trades.reduce((a, t) => a + (Number(t.rr) || 0), 0) / trades.length
    : 0;

  const sumIn = (windowMs: number) =>
    trades
      .filter((t) => now - new Date(t.traded_at).getTime() <= windowMs)
      .reduce((a, t) => a + (Number(t.pnl) || 0), 0);

  const weekly = sumIn(7 * 86400_000);
  const prevWeekly =
    sumIn(14 * 86400_000) - weekly;
  const weeklyDelta = prevWeekly === 0
    ? (weekly === 0 ? 0 : 100)
    : ((weekly - prevWeekly) / Math.abs(prevWeekly)) * 100;
  const monthly = sumIn(30 * 86400_000);
  const prevMonthly = sumIn(60 * 86400_000) - monthly;
  const monthlyDelta = prevMonthly === 0
    ? (monthly === 0 ? 0 : 100)
    : ((monthly - prevMonthly) / Math.abs(prevMonthly)) * 100;
  const yearly = sumIn(365 * 86400_000);
  const prevYearly = sumIn(2 * 365 * 86400_000) - yearly;
  const yearlyDelta = prevYearly === 0
    ? (yearly === 0 ? 0 : 100)
    : ((yearly - prevYearly) / Math.abs(prevYearly)) * 100;

  const sorted = [...trades].sort((a, b) => (Number(b.pnl) || 0) - (Number(a.pnl) || 0));
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];

  const recent = [...trades].slice(-6).reverse();

  return (
    <div className="px-5 pt-10 pb-8 lg:px-8 lg:pt-8">
      {/* Topbar */}
      <header className="mb-7 flex items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Dashboard
          </p>
          <h1 className="mt-1 text-[26px] font-bold tracking-tight lg:text-3xl">
            Welcome back, <span className="text-gradient">{firstName}</span>
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <div className="glass hidden h-10 items-center gap-2 rounded-full px-3 lg:flex lg:w-72">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input
              placeholder="Search trades, assets…"
              className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
          <button className="glass relative flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground">
            <Bell className="h-4 w-4" />
            <span className="absolute right-2.5 top-2.5 h-1.5 w-1.5 rounded-full bg-primary" />
          </button>
          <div className="glow flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-primary to-success text-[13px] font-bold text-primary-foreground">
            {firstName.charAt(0)}
          </div>
        </div>
      </header>

      {/* Hero stat cards */}
      <section className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <HeroStat label="Weekly Profit" value={weekly} delta={weeklyDelta} accent="primary" />
        <HeroStat label="Monthly Profit" value={monthly} delta={monthlyDelta} accent="success" />
        <HeroStat label="Yearly Profit" value={yearly} delta={yearlyDelta} accent="violet" />
        <OverallCard total={total} winrate={winrate} />
      </section>

      {/* Main grid */}
      <section className="grid gap-5 lg:grid-cols-3">
        {/* Performance chart */}
        <div className="glass rounded-3xl p-5 lg:col-span-2 lg:p-6">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                Performance
              </p>
              <h2 className="mt-0.5 text-lg font-semibold tracking-tight">Equity Curve</h2>
            </div>
            <div className="glass flex gap-1 rounded-full p-1">
              {(["1W", "1M", "3M", "1Y", "ALL"] as Range[]).map((r) => (
                <button
                  key={r}
                  onClick={() => setRange(r)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide transition-all ${
                    range === r
                      ? "bg-primary text-primary-foreground shadow"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
          <div className="h-64 lg:h-72">
            {equity.length > 1 ? (
              <ResponsiveContainer>
                <AreaChart data={equity} margin={{ left: 0, right: 0, top: 8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="eqfill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="oklch(0.82 0.16 175)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="oklch(0.82 0.16 175)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="eqstroke" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="oklch(0.82 0.16 175)" />
                      <stop offset="100%" stopColor="oklch(0.78 0.18 155)" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="oklch(1 0 0 / 0.04)" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(d) =>
                      new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" })
                    }
                    stroke="oklch(0.65 0.015 240)"
                    fontSize={10}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="oklch(0.65 0.015 240)"
                    fontSize={10}
                    tickLine={false}
                    axisLine={false}
                    width={36}
                    tickFormatter={(v) => `$${v}`}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "oklch(0.15 0.008 240 / 0.95)",
                      backdropFilter: "blur(12px)",
                      border: "1px solid oklch(1 0 0 / 0.1)",
                      borderRadius: 12,
                      fontSize: 12,
                    }}
                    labelFormatter={(d) =>
                      new Date(d as string).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })
                    }
                    formatter={(v: number) => [`$${v.toFixed(2)}`, "Equity"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="url(#eqstroke)"
                    strokeWidth={2.5}
                    fill="url(#eqfill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full flex-col items-center justify-center text-center text-muted-foreground">
                <ActivityIcon className="mb-2 h-6 w-6 opacity-40" />
                <p className="text-sm">No data in this range yet.</p>
              </div>
            )}
          </div>
        </div>

        {/* Goals widget */}
        <div className="glass flex flex-col gap-4 rounded-3xl p-5 lg:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Goals</p>
              <h2 className="mt-0.5 text-lg font-semibold tracking-tight">Stay Consistent</h2>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/15 text-primary">
              <Trophy className="h-4 w-4" />
            </div>
          </div>
          <GoalBar
            label="Weekly"
            current={weekly}
            target={Number(goals?.weekly_target) || 1000}
          />
          <GoalBar
            label="Monthly"
            current={monthly}
            target={Number(goals?.monthly_target) || 4000}
          />
          <GoalBar
            label="Yearly"
            current={yearly}
            target={(Number(goals?.monthly_target) || 4000) * 12}
          />
          <div className="mt-auto rounded-2xl border border-white/5 bg-background/40 p-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                Streak
              </p>
            </div>
            <p className="mt-1 text-2xl font-bold">
              {goals?.consistency_streak ?? 0}
              <span className="ml-1 text-xs font-medium text-muted-foreground">days</span>
            </p>
          </div>
        </div>
      </section>

      {/* KPI Row */}
      <section className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-6">
        <KpiCard icon={<TrendingUp />} label="Win Rate" value={`${winrate.toFixed(0)}%`} positive />
        <KpiCard icon={<Target />} label="Avg RR" value={avgRR.toFixed(2)} />
        <KpiCard
          icon={<ArrowUpRight />}
          label="Best Trade"
          value={best?.pnl ? `+$${Number(best.pnl).toFixed(0)}` : "—"}
          positive
        />
        <KpiCard
          icon={<ArrowDownRight />}
          label="Worst Trade"
          value={worst?.pnl ? `$${Number(worst.pnl).toFixed(0)}` : "—"}
          negative
        />
        <KpiCard icon={<Clock />} label="Avg Hold" value="2h 14m" />
        <KpiCard icon={<ActivityIcon />} label="Trades" value={`${trades.length}`} />
      </section>

      {/* Trade overview + Activity */}
      <section className="mt-5 grid gap-5 lg:grid-cols-3">
        <div className="glass rounded-3xl p-5 lg:col-span-2 lg:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                Latest activity
              </p>
              <h2 className="mt-0.5 text-lg font-semibold tracking-tight">Recent Trades</h2>
            </div>
            <button
              onClick={() => navigate({ to: "/journal" })}
              className="text-[11px] font-semibold uppercase tracking-wider text-primary hover:underline"
            >
              View all
            </button>
          </div>

          {/* Mobile cards / Desktop table */}
          <div className="lg:hidden">
            {recent.length === 0 && <EmptyTrades />}
            <div className="space-y-2">
              {recent.map((t) => (
                <TradeRowMobile key={t.id} t={t} />
              ))}
            </div>
          </div>
          <div className="hidden lg:block">
            {recent.length === 0 ? (
              <EmptyTrades />
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                    <th className="pb-3 font-semibold">Trade</th>
                    <th className="pb-3 font-semibold">Pair</th>
                    <th className="pb-3 font-semibold">Entry</th>
                    <th className="pb-3 font-semibold">Exit</th>
                    <th className="pb-3 font-semibold">P/L</th>
                    <th className="pb-3 font-semibold">RR</th>
                    <th className="pb-3 font-semibold">Emotion</th>
                    <th className="pb-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((t) => (
                    <TradeRowDesktop key={t.id} t={t} />
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Activity feed */}
        <div className="glass rounded-3xl p-5 lg:p-6">
          <div className="mb-4">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Feed</p>
            <h2 className="mt-0.5 text-lg font-semibold tracking-tight">Activity</h2>
          </div>
          <ol className="relative space-y-4 border-l border-white/8 pl-5">
            {buildFeed(trades).map((f, i) => (
              <li key={i} className="relative">
                <span
                  className={`absolute -left-[26px] top-1.5 flex h-4 w-4 items-center justify-center rounded-full ${f.dotBg}`}
                >
                  <f.Icon className="h-2.5 w-2.5 text-background" />
                </span>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  {f.time}
                </p>
                <p className="mt-0.5 text-[13px] font-medium leading-snug">{f.title}</p>
                {f.sub && <p className="text-[11px] text-muted-foreground">{f.sub}</p>}
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}

/* ---------- Sub-components ---------- */

function HeroStat({
  label,
  value,
  delta,
  accent,
}: {
  label: string;
  value: number;
  delta: number;
  accent: "primary" | "success" | "violet";
}) {
  const up = value >= 0;
  const grad =
    accent === "primary"
      ? "from-primary/25 to-transparent"
      : accent === "success"
      ? "from-success/25 to-transparent"
      : "from-[oklch(0.7_0.2_295)]/25 to-transparent";
  return (
    <div className="glass group relative overflow-hidden rounded-3xl p-4 transition-all hover:-translate-y-0.5 hover:shadow-lg lg:p-5">
      <div className={`absolute inset-x-0 -top-12 h-24 bg-gradient-to-b ${grad} blur-2xl`} />
      <div className="relative">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <p
          className={`mt-2 text-2xl font-bold tabular-nums lg:text-3xl ${
            up ? "text-foreground" : "text-destructive"
          }`}
        >
          {up ? "+" : ""}${Math.abs(value).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
        </p>
        <div className="mt-2 flex items-center gap-1 text-[11px] font-semibold tabular-nums">
          {delta >= 0 ? (
            <TrendingUp className="h-3 w-3 text-success" />
          ) : (
            <TrendingDown className="h-3 w-3 text-destructive" />
          )}
          <span className={delta >= 0 ? "text-success" : "text-destructive"}>
            {delta >= 0 ? "+" : ""}
            {delta.toFixed(1)}%
          </span>
          <span className="text-muted-foreground">vs prev</span>
        </div>
      </div>
    </div>
  );
}

function OverallCard({ total, winrate }: { total: number; winrate: number }) {
  return (
    <div className="glow relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary/90 to-success/80 p-4 text-primary-foreground transition-all hover:-translate-y-0.5 lg:p-5">
      <p className="text-[10px] font-semibold uppercase tracking-wider opacity-80">
        Overall Performance
      </p>
      <p className="mt-2 text-2xl font-bold tabular-nums lg:text-3xl">
        {total >= 0 ? "+" : ""}${Math.abs(total).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
      </p>
      <div className="mt-2 flex items-center gap-2 text-[11px] font-semibold">
        <span className="rounded-full bg-background/20 px-2 py-0.5">
          {winrate.toFixed(0)}% win rate
        </span>
      </div>
    </div>
  );
}

function GoalBar({
  label,
  current,
  target,
}: {
  label: string;
  current: number;
  target: number;
}) {
  const pct = Math.min(100, Math.max(0, (current / target) * 100));
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <p className="text-[11px] font-bold tabular-nums">
          <span className="text-foreground">${current.toFixed(0)}</span>
          <span className="text-muted-foreground"> / ${target.toFixed(0)}</span>
        </p>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted/60">
        <div
          className="h-full rounded-full bg-gradient-to-r from-primary to-success transition-all duration-700"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function KpiCard({
  icon,
  label,
  value,
  positive,
  negative,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  positive?: boolean;
  negative?: boolean;
}) {
  const color = positive ? "text-success" : negative ? "text-destructive" : "text-foreground";
  return (
    <div className="glass flex items-center gap-3 rounded-2xl p-3 transition-colors hover:bg-white/[0.04]">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted/60 text-muted-foreground [&_svg]:h-4 [&_svg]:w-4">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="truncate text-[10px] uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <p className={`truncate text-base font-bold tabular-nums ${color}`}>{value}</p>
      </div>
    </div>
  );
}

function StatusBadge({ outcome }: { outcome: string | null }) {
  const map: Record<string, string> = {
    win: "bg-success/15 text-success",
    loss: "bg-destructive/15 text-destructive",
    breakeven: "bg-muted text-muted-foreground",
  };
  const label = outcome
    ? outcome === "win"
      ? "Win"
      : outcome === "loss"
      ? "Loss"
      : "Breakeven"
    : "Open";
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
        outcome ? map[outcome] : "bg-muted text-muted-foreground"
      }`}
    >
      {label}
    </span>
  );
}

function EmotionTag({ emotion }: { emotion: string | null }) {
  if (!emotion) return <span className="text-muted-foreground">—</span>;
  const norm = emotion.toLowerCase();
  const palette: Record<string, string> = {
    confident: "bg-success/10 text-success border-success/20",
    calm: "bg-primary/10 text-primary border-primary/20",
    fear: "bg-destructive/10 text-destructive border-destructive/20",
    fomo: "bg-[oklch(0.78_0.15_70)]/10 text-[oklch(0.78_0.15_70)] border-[oklch(0.78_0.15_70)]/20",
    revenge: "bg-destructive/10 text-destructive border-destructive/20",
  };
  return (
    <span
      className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${
        palette[norm] ?? "bg-muted/40 text-muted-foreground border-white/5"
      }`}
    >
      {emotion}
    </span>
  );
}

function TradeRowDesktop({ t }: { t: Trade }) {
  const pnl = Number(t.pnl) || 0;
  return (
    <tr className="border-t border-white/5 text-[13px] transition-colors hover:bg-white/[0.03]">
      <td className="py-3 font-medium">{t.title}</td>
      <td className="py-3 font-mono text-xs text-muted-foreground">{t.asset ?? "—"}</td>
      <td className="py-3 tabular-nums">{t.entry ?? "—"}</td>
      <td className="py-3 tabular-nums">{t.take_profit ?? "—"}</td>
      <td className={`py-3 font-semibold tabular-nums ${pnl >= 0 ? "text-success" : "text-destructive"}`}>
        {pnl >= 0 ? "+" : ""}${pnl.toFixed(2)}
      </td>
      <td className="py-3 tabular-nums text-muted-foreground">{t.rr ? `${Number(t.rr).toFixed(2)}R` : "—"}</td>
      <td className="py-3"><EmotionTag emotion={t.emotion} /></td>
      <td className="py-3"><StatusBadge outcome={t.outcome} /></td>
    </tr>
  );
}

function TradeRowMobile({ t }: { t: Trade }) {
  const pnl = Number(t.pnl) || 0;
  return (
    <div className="rounded-2xl border border-white/5 bg-background/30 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold">{t.title}</p>
          <p className="mt-0.5 font-mono text-[10px] uppercase text-muted-foreground">
            {t.asset ?? "—"} · {t.direction ?? "—"}
          </p>
        </div>
        <p
          className={`shrink-0 text-sm font-bold tabular-nums ${
            pnl >= 0 ? "text-success" : "text-destructive"
          }`}
        >
          {pnl >= 0 ? "+" : ""}${pnl.toFixed(2)}
        </p>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <StatusBadge outcome={t.outcome} />
        <EmotionTag emotion={t.emotion} />
        {t.rr && (
          <span className="text-[10px] font-semibold tabular-nums text-muted-foreground">
            {Number(t.rr).toFixed(2)}R
          </span>
        )}
      </div>
    </div>
  );
}

function EmptyTrades() {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 py-10 text-center">
      <ActivityIcon className="mb-2 h-6 w-6 text-muted-foreground opacity-40" />
      <p className="text-sm text-muted-foreground">No trades yet. Add your first one to start.</p>
    </div>
  );
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.round(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return `${d}d ago`;
}

function buildFeed(trades: Trade[]) {
  const items: {
    Icon: typeof ActivityIcon;
    title: string;
    sub?: string;
    time: string;
    dotBg: string;
  }[] = [];
  const recent = [...trades].slice(-3).reverse();
  recent.forEach((t) => {
    const pnl = Number(t.pnl) || 0;
    items.push({
      Icon: pnl >= 0 ? TrendingUp : TrendingDown,
      title: `${t.title}`,
      sub: `${t.asset ?? "—"} · ${pnl >= 0 ? "+" : ""}$${pnl.toFixed(2)}`,
      time: timeAgo(t.traded_at),
      dotBg: pnl >= 0 ? "bg-success" : "bg-destructive",
    });
  });
  items.push({
    Icon: Sparkles,
    title: "AI insight ready",
    sub: "Your win-rate on London session is up 12%.",
    time: "1h ago",
    dotBg: "bg-primary",
  });
  items.push({
    Icon: FileText,
    title: "Journal entry saved",
    sub: "Reflection on EURUSD swing setup.",
    time: "3h ago",
    dotBg: "bg-[oklch(0.7_0.2_295)]",
  });
  items.push({
    Icon: Newspaper,
    title: "High-impact news",
    sub: "FOMC statement scheduled tomorrow 20:00.",
    time: "5h ago",
    dotBg: "bg-[oklch(0.78_0.15_70)]",
  });
  return items;
}
