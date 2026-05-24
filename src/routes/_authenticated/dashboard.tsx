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
  Trophy,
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

  const firstName = useMemo(() => {
    const n = profile?.display_name ?? profile?.email?.split("@")[0] ?? "Trader";
    return n.charAt(0).toUpperCase() + n.slice(1);
  }, [profile]);

  const now = Date.now();
  const ms: Record<Range, number> = {
    "1W": 7 * 86400_000,
    "1M": 30 * 86400_000,
    "3M": 90 * 86400_000,
    "1Y": 365 * 86400_000,
    ALL: Infinity,
  };

  const equity = useMemo(() => {
    let acc = 0;
    return trades
      .filter((t) => now - new Date(t.traded_at).getTime() <= ms[range])
      .map((t) => {
        acc += Number(t.pnl) || 0;
        return { date: t.traded_at, value: Number(acc.toFixed(2)) };
      });
  }, [trades, range]);

  const total = trades.reduce((a, t) => a + (Number(t.pnl) || 0), 0);
  const wins = trades.filter((t) => t.outcome === "win").length;
  const winrate = trades.length ? (wins / trades.length) * 100 : 0;
  const avgRR = trades.length
    ? trades.reduce((a, t) => a + (Number(t.rr) || 0), 0) / trades.length
    : 0;

  const weekly = trades
    .filter((t) => now - new Date(t.traded_at).getTime() <= 7 * 86400_000)
    .reduce((a, t) => a + (Number(t.pnl) || 0), 0);

  const recent = [...trades].slice(-5).reverse();

  return (
    <div className="px-5 pt-10 pb-8 lg:px-8 lg:pt-8 max-w-6xl mx-auto">
      {/* Header */}
      <header className="mb-6">
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          Dashboard
        </p>
        <h1 className="mt-1 text-[26px] font-bold tracking-tight lg:text-3xl">
          Welcome back, <span className="text-gradient">{firstName}</span>
        </h1>
      </header>

      {/* Hero balance card */}
      <section className="mb-5">
        <div className="glow relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary/90 to-success/80 p-6 text-primary-foreground">
          <p className="text-[11px] font-semibold uppercase tracking-wider opacity-80">
            Total P&amp;L
          </p>
          <p className="mt-2 text-4xl font-bold tabular-nums lg:text-5xl">
            {total >= 0 ? "+" : "-"}$
            {Math.abs(total).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-semibold">
            <span className="rounded-full bg-background/20 px-2.5 py-1">
              {winrate.toFixed(0)}% win rate
            </span>
            <span className="rounded-full bg-background/20 px-2.5 py-1 tabular-nums">
              {weekly >= 0 ? "+" : "-"}${Math.abs(weekly).toFixed(0)} this week
            </span>
          </div>
        </div>
      </section>

      {/* Equity chart */}
      <section className="glass mb-5 rounded-3xl p-5 lg:p-6">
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
        <div className="h-56 lg:h-64">
          {equity.length > 1 ? (
            <ResponsiveContainer>
              <AreaChart data={equity} margin={{ left: 0, right: 0, top: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="eqfill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.82 0.16 175)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="oklch(0.82 0.16 175)" stopOpacity={0} />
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
                  stroke="oklch(0.82 0.16 175)"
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
      </section>

      {/* KPI Row — 3 essentials */}
      <section className="mb-5 grid grid-cols-3 gap-3">
        <KpiCard icon={<TrendingUp />} label="Win Rate" value={`${winrate.toFixed(0)}%`} />
        <KpiCard icon={<Target />} label="Avg RR" value={avgRR.toFixed(2)} />
        <KpiCard icon={<Trophy />} label="Trades" value={`${trades.length}`} />
      </section>

      {/* Recent Trades */}
      <section className="glass rounded-3xl p-5 lg:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">Recent Trades</h2>
          <button
            onClick={() => navigate({ to: "/journal" })}
            className="text-[11px] font-semibold uppercase tracking-wider text-primary hover:underline"
          >
            View all
          </button>
        </div>

        {recent.length === 0 ? (
          <EmptyTrades />
        ) : (
          <div className="space-y-2">
            {recent.map((t) => (
              <TradeRow key={t.id} t={t} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/* ---------- Sub-components ---------- */

function KpiCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="glass flex flex-col gap-2 rounded-2xl p-3 lg:flex-row lg:items-center lg:gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted/60 text-muted-foreground [&_svg]:h-4 [&_svg]:w-4">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="truncate text-[10px] uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <p className="truncate text-base font-bold tabular-nums">{value}</p>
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
      : "BE"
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

function TradeRow({ t }: { t: Trade }) {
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
      <div className="mt-2 flex items-center gap-2">
        <StatusBadge outcome={t.outcome} />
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
