import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpRight,
  Plus,
  TrendingUp,
  TrendingDown,
  Target,
  Flame,
  Trophy,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: DashboardPage,
});

type Trade = {
  id: string;
  title: string;
  asset: string | null;
  direction: string | null;
  pnl: number | null;
  rr: number | null;
  outcome: string | null;
  traded_at: string;
};

type Range = "1W" | "1M" | "3M" | "ALL";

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
      return { display_name: data?.display_name ?? null };
    },
  });

  const { data: trades = [] } = useQuery({
    queryKey: ["trades", "all"],
    queryFn: async (): Promise<Trade[]> => {
      const { data } = await supabase
        .from("trades")
        .select("id,title,asset,direction,pnl,rr,outcome,traded_at")
        .order("traded_at", { ascending: true });
      return (data as Trade[]) ?? [];
    },
  });

  const username = useMemo(() => {
    const n = profile?.display_name?.trim();
    return n && n.length > 0 ? n : "Trader";
  }, [profile]);

  const now = Date.now();
  const ms: Record<Range, number> = {
    "1W": 7 * 86400_000,
    "1M": 30 * 86400_000,
    "3M": 90 * 86400_000,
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
  const losses = trades.filter((t) => t.outcome === "loss").length;
  const winrate = trades.length ? (wins / trades.length) * 100 : 0;
  const avgRR = trades.length
    ? trades.reduce((a, t) => a + (Number(t.rr) || 0), 0) / trades.length
    : 0;

  const weekly = trades
    .filter((t) => now - new Date(t.traded_at).getTime() <= 7 * 86400_000)
    .reduce((a, t) => a + (Number(t.pnl) || 0), 0);

  // Best trade
  const best = trades.reduce<Trade | null>(
    (a, t) => ((Number(t.pnl) || 0) > (Number(a?.pnl) || -Infinity) ? t : a),
    null,
  );

  // Streak (consecutive wins/losses from most recent)
  const streak = useMemo(() => {
    const sorted = [...trades].reverse();
    if (sorted.length === 0) return { count: 0, kind: "none" as const };
    const kind = sorted[0].outcome;
    if (kind !== "win" && kind !== "loss") return { count: 0, kind: "none" as const };
    let c = 0;
    for (const t of sorted) {
      if (t.outcome === kind) c++;
      else break;
    }
    return { count: c, kind };
  }, [trades]);

  // Last 7 days bar data
  const last7 = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - (6 - i));
      return { day: d, label: d.toLocaleDateString("en-US", { weekday: "narrow" }), pnl: 0 };
    });
    for (const t of trades) {
      const td = new Date(t.traded_at);
      td.setHours(0, 0, 0, 0);
      const idx = days.findIndex((d) => d.day.getTime() === td.getTime());
      if (idx >= 0) days[idx].pnl += Number(t.pnl) || 0;
    }
    return days.map((d, i) => ({ name: d.label + i, label: d.label, pnl: Number(d.pnl.toFixed(2)) }));
  }, [trades]);

  const rangeChange = equity.length > 1 ? equity[equity.length - 1].value - equity[0].value : 0;
  const rangeUp = rangeChange >= 0;

  const recent = [...trades].slice(-4).reverse();

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 18) return "Good afternoon";
    return "Good evening";
  })();

  return (
    <div className="mx-auto max-w-2xl px-5 pt-12 pb-10 lg:px-8 lg:pt-14">
      {/* Greeting */}
      <header className="mb-8">
        <p className="text-[13px] font-medium text-muted-foreground">{greeting},</p>
        <h1 className="mt-0.5 text-[32px] font-bold tracking-tight leading-tight text-success">
          {username}
        </h1>
      </header>

      {/* Hero — Balance + Chart */}
      <section className="glass relative mb-5 overflow-hidden rounded-[28px] p-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Net P&amp;L
            </p>
            <p className="mt-2 text-[44px] font-bold leading-none tabular-nums tracking-tight">
              <span className="text-muted-foreground/60 text-3xl mr-0.5 align-top">$</span>
              {total.toLocaleString("en-US", { maximumFractionDigits: 0 })}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold tabular-nums ${
              rangeUp ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive"
            }`}
          >
            {rangeUp ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {rangeUp ? "+" : "−"}${Math.abs(rangeChange).toFixed(0)}
          </span>
        </div>

        <div className="mt-5 h-28 -mx-1">
          {equity.length > 1 ? (
            <ResponsiveContainer>
              <AreaChart data={equity} margin={{ left: 0, right: 0, top: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="eqfill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.78 0.18 155)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="oklch(0.78 0.18 155)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" hide />
                <YAxis hide domain={["dataMin", "dataMax"]} />
                <Tooltip
                  cursor={{ stroke: "oklch(1 0 0 / 0.15)", strokeWidth: 1 }}
                  contentStyle={{
                    background: "oklch(0.15 0.008 240 / 0.95)",
                    backdropFilter: "blur(12px)",
                    border: "1px solid oklch(1 0 0 / 0.1)",
                    borderRadius: 10,
                    fontSize: 11,
                    padding: "6px 10px",
                  }}
                  labelFormatter={(d) =>
                    new Date(d as string).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })
                  }
                  formatter={(v: number) => [`$${v.toFixed(2)}`, "Equity"]}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="oklch(0.78 0.18 155)"
                  strokeWidth={2}
                  fill="url(#eqfill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-[12px] text-muted-foreground">
              Add a trade to see your curve.
            </div>
          )}
        </div>

        <div className="mt-3 flex justify-center gap-1">
          {(["1W", "1M", "3M", "ALL"] as Range[]).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all ${
                range === r ? "bg-foreground/10 text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </section>

      {/* KPI Row */}
      <section className="mb-5 grid grid-cols-2 gap-2.5">
        <KpiCard
          icon={<Target className="h-3.5 w-3.5" />}
          label="Win rate"
          value={`${winrate.toFixed(0)}%`}
          sub={`${wins}W · ${losses}L`}
          accent={winrate >= 50}
        />
        <KpiCard
          icon={<TrendingUp className="h-3.5 w-3.5" />}
          label="Avg RR"
          value={avgRR.toFixed(2)}
          sub={`${trades.length} trades`}
        />
        <KpiCard
          icon={<Flame className="h-3.5 w-3.5" />}
          label={streak.kind === "win" ? "Win streak" : streak.kind === "loss" ? "Loss streak" : "Streak"}
          value={`${streak.count}`}
          sub={streak.kind === "none" ? "—" : streak.kind === "win" ? "On fire" : "Reset focus"}
          accent={streak.kind === "win" ? true : streak.kind === "loss" ? false : undefined}
        />
        <KpiCard
          icon={<Trophy className="h-3.5 w-3.5" />}
          label="Best trade"
          value={best ? `+$${(Number(best.pnl) || 0).toFixed(0)}` : "—"}
          sub={best?.asset ?? "No trades yet"}
          accent={best ? true : undefined}
        />
      </section>

      {/* Last 7 days */}
      <section className="glass mb-5 rounded-[24px] p-5">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-[15px] font-semibold tracking-tight">Last 7 days</h2>
          <p
            className={`text-[13px] font-semibold tabular-nums ${
              weekly >= 0 ? "text-success" : "text-destructive"
            }`}
          >
            {weekly >= 0 ? "+" : "−"}${Math.abs(weekly).toFixed(0)}
          </p>
        </div>
        <div className="h-24">
          <ResponsiveContainer>
            <BarChart data={last7} margin={{ left: 0, right: 0, top: 4, bottom: 0 }}>
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: "oklch(0.65 0.015 240)" }}
              />
              <YAxis hide />
              <Tooltip
                cursor={{ fill: "oklch(1 0 0 / 0.04)" }}
                contentStyle={{
                  background: "oklch(0.15 0.008 240 / 0.95)",
                  border: "1px solid oklch(1 0 0 / 0.1)",
                  borderRadius: 10,
                  fontSize: 11,
                  padding: "6px 10px",
                }}
                formatter={(v: number) => [`$${v.toFixed(2)}`, "P&L"]}
                labelFormatter={() => ""}
              />
              <Bar dataKey="pnl" radius={[4, 4, 4, 4]}>
                {last7.map((d, i) => (
                  <rect
                    key={i}
                    fill={d.pnl >= 0 ? "oklch(0.78 0.18 155)" : "oklch(0.65 0.22 22)"}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Recent trades */}
      <section>
        <div className="mb-3 flex items-center justify-between px-1">
          <h2 className="text-[15px] font-semibold tracking-tight">Recent trades</h2>
          <button
            onClick={() => navigate({ to: "/journal" })}
            className="flex items-center gap-0.5 text-[13px] font-medium text-primary"
          >
            See all
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {recent.length === 0 ? (
          <button
            onClick={() => navigate({ to: "/journal" })}
            className="glass flex w-full flex-col items-center justify-center rounded-[24px] py-10 text-center transition active:scale-[0.99]"
          >
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-success/15 text-success">
              <Plus className="h-5 w-5" />
            </div>
            <p className="text-[13px] font-medium">Log your first trade</p>
            <p className="mt-0.5 text-[12px] text-muted-foreground">Track P&amp;L, RR & emotion</p>
          </button>
        ) : (
          <div className="glass divide-y divide-white/[0.06] overflow-hidden rounded-[24px]">
            {recent.map((t) => (
              <TradeRow key={t.id} t={t} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function KpiCard({
  icon,
  label,
  value,
  sub,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  accent?: boolean;
}) {
  return (
    <div className="glass rounded-2xl p-3.5">
      <div className="flex items-center gap-1.5 text-muted-foreground">
        {icon}
        <p className="text-[10px] uppercase tracking-wider">{label}</p>
      </div>
      <p
        className={`mt-1.5 text-[20px] font-bold tabular-nums leading-tight tracking-tight ${
          accent === undefined ? "" : accent ? "text-success" : "text-destructive"
        }`}
      >
        {value}
      </p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">{sub}</p>
    </div>
  );
}

function TradeRow({ t }: { t: Trade }) {
  const pnl = Number(t.pnl) || 0;
  const up = pnl >= 0;
  return (
    <div className="flex items-center gap-3 px-4 py-3.5">
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
          up ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive"
        }`}
      >
        {up ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold leading-tight">{t.title}</p>
        <p className="mt-0.5 font-mono text-[10px] uppercase text-muted-foreground">
          {t.asset ?? "—"} · {t.direction ?? "—"}
          {t.rr ? ` · ${Number(t.rr).toFixed(2)}R` : ""}
        </p>
      </div>
      <p
        className={`shrink-0 text-[14px] font-semibold tabular-nums ${
          up ? "text-success" : "text-destructive"
        }`}
      >
        {up ? "+" : "−"}${Math.abs(pnl).toFixed(0)}
      </p>
    </div>
  );
}
