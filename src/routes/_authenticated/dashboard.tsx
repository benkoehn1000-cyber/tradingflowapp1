import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity as ActivityIcon, ArrowUpRight } from "lucide-react";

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
      return { email: u.user.email, display_name: data?.display_name ?? null };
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

  const firstName = useMemo(() => {
    const n = profile?.display_name ?? profile?.email?.split("@")[0] ?? "Trader";
    return n.charAt(0).toUpperCase() + n.slice(1);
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
  const winrate = trades.length ? (wins / trades.length) * 100 : 0;
  const avgRR = trades.length
    ? trades.reduce((a, t) => a + (Number(t.rr) || 0), 0) / trades.length
    : 0;

  const weekly = trades
    .filter((t) => now - new Date(t.traded_at).getTime() <= 7 * 86400_000)
    .reduce((a, t) => a + (Number(t.pnl) || 0), 0);

  const recent = [...trades].slice(-3).reverse();

  const fmt = (n: number) =>
    `${n >= 0 ? "+" : "−"}$${Math.abs(n).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;

  return (
    <div className="mx-auto max-w-2xl px-5 pt-10 pb-8 lg:px-8 lg:pt-12">
      {/* Greeting */}
      <header className="mb-8">
        <p className="text-[13px] text-muted-foreground">
          {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
        </p>
        <h1 className="mt-1 text-[28px] font-bold tracking-tight">
          Hello, {firstName}
        </h1>
      </header>

      {/* Balance — quiet hero */}
      <section className="mb-8">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
          Total P&amp;L
        </p>
        <p
          className={`mt-2 text-5xl font-bold tabular-nums tracking-tight ${
            total >= 0 ? "text-foreground" : "text-destructive"
          }`}
        >
          {fmt(total)}
        </p>
        <p className="mt-1 text-[13px] tabular-nums text-muted-foreground">
          {fmt(weekly)} this week
        </p>
      </section>

      {/* Equity chart */}
      <section className="glass mb-6 rounded-3xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold tracking-tight">Equity</h2>
          <div className="flex gap-1 rounded-full bg-muted/40 p-0.5">
            {(["1W", "1M", "3M", "ALL"] as Range[]).map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all ${
                  range === r
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
        <div className="h-44">
          {equity.length > 1 ? (
            <ResponsiveContainer>
              <AreaChart data={equity} margin={{ left: 0, right: 0, top: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="eqfill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.82 0.16 175)" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="oklch(0.82 0.16 175)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" hide />
                <YAxis hide domain={["dataMin", "dataMax"]} />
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
                    })
                  }
                  formatter={(v: number) => [`$${v.toFixed(2)}`, "Equity"]}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="oklch(0.82 0.16 175)"
                  strokeWidth={2}
                  fill="url(#eqfill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full flex-col items-center justify-center text-center text-muted-foreground">
              <ActivityIcon className="mb-2 h-5 w-5 opacity-40" />
              <p className="text-[13px]">No data yet.</p>
            </div>
          )}
        </div>
      </section>

      {/* Stats — 3 essentials, simple */}
      <section className="mb-6 grid grid-cols-3 divide-x divide-white/5 rounded-3xl glass">
        <Stat label="Win rate" value={`${winrate.toFixed(0)}%`} />
        <Stat label="Avg RR" value={avgRR.toFixed(2)} />
        <Stat label="Trades" value={`${trades.length}`} />
      </section>

      {/* Recent — only 3 */}
      <section>
        <div className="mb-3 flex items-center justify-between px-1">
          <h2 className="text-[15px] font-semibold tracking-tight">Recent</h2>
          <button
            onClick={() => navigate({ to: "/journal" })}
            className="flex items-center gap-0.5 text-[13px] font-medium text-primary"
          >
            All <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {recent.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/10 py-10 text-center">
            <p className="text-[13px] text-muted-foreground">No trades yet.</p>
          </div>
        ) : (
          <div className="glass divide-y divide-white/5 rounded-3xl overflow-hidden">
            {recent.map((t) => (
              <TradeRow key={t.id} t={t} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-4">
      <p className="text-lg font-bold tabular-nums tracking-tight">{value}</p>
      <p className="mt-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
    </div>
  );
}

function TradeRow({ t }: { t: Trade }) {
  const pnl = Number(t.pnl) || 0;
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3.5">
      <div className="min-w-0">
        <p className="truncate text-[14px] font-semibold">{t.title}</p>
        <p className="mt-0.5 font-mono text-[10px] uppercase text-muted-foreground">
          {t.asset ?? "—"} · {t.direction ?? "—"}
        </p>
      </div>
      <p
        className={`shrink-0 text-[14px] font-semibold tabular-nums ${
          pnl >= 0 ? "text-success" : "text-destructive"
        }`}
      >
        {pnl >= 0 ? "+" : "−"}${Math.abs(pnl).toFixed(2)}
      </p>
    </div>
  );
}
