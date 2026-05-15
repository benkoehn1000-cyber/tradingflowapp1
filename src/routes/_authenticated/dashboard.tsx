import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { LineChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { TrendingUp, Target, Clock, Zap, LogOut } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/dashboard")({ component: DashboardPage });

type Trade = {
  pnl: number | null;
  rr: number | null;
  outcome: string | null;
  strategy: string | null;
  traded_at: string;
};

function DashboardPage() {
  const navigate = useNavigate();
  const { data: trades = [] } = useQuery({
    queryKey: ["trades", "all"],
    queryFn: async (): Promise<Trade[]> => {
      const { data } = await supabase
        .from("trades")
        .select("pnl,rr,outcome,strategy,traded_at")
        .order("traded_at", { ascending: true });
      return (data as Trade[]) ?? [];
    },
  });

  const total = trades.reduce((a, t) => a + (Number(t.pnl) || 0), 0);
  const wins = trades.filter((t) => t.outcome === "win").length;
  const winrate = trades.length ? (wins / trades.length) * 100 : 0;
  const avgRR = trades.length
    ? trades.reduce((a, t) => a + (Number(t.rr) || 0), 0) / trades.length
    : 0;

  const stratCounts: Record<string, number> = {};
  trades.forEach((t) => { if (t.strategy) stratCounts[t.strategy] = (stratCounts[t.strategy] || 0) + 1; });
  const bestStrat = Object.entries(stratCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";

  let acc = 0;
  const equity = trades.map((t) => { acc += Number(t.pnl) || 0; return { date: t.traded_at, value: acc }; });

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast.success("Ausgeloggt");
    navigate({ to: "/login" });
  };

  return (
    <div className="px-5 pt-14">
      <div className="mb-6 flex items-start justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Performance</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Stats</h1>
        </div>
        <button onClick={handleLogout} className="flex h-10 w-10 items-center justify-center rounded-2xl glass text-muted-foreground">
          <LogOut className="h-4 w-4" />
        </button>
      </div>

      <div className="glass mb-4 rounded-3xl p-6">
        <p className="text-xs uppercase tracking-wider text-muted-foreground">Gesamtgewinn</p>
        <p className={`mt-2 text-4xl font-bold ${total >= 0 ? "text-gradient" : "text-destructive"}`}>
          {total > 0 ? "+" : ""}{total.toFixed(2)}€
        </p>
        <p className="mt-1 text-xs text-muted-foreground">{trades.length} Trades insgesamt</p>

        {equity.length > 1 && (
          <div className="mt-4 h-32">
            <ResponsiveContainer>
              <LineChart data={equity}>
                <defs>
                  <linearGradient id="eq" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="oklch(0.82 0.16 175)" />
                    <stop offset="100%" stopColor="oklch(0.78 0.18 155)" />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" hide />
                <YAxis hide domain={["auto", "auto"]} />
                <Tooltip contentStyle={{ background: "oklch(0.15 0.008 240)", border: "1px solid oklch(1 0 0 / 0.1)", borderRadius: 12, fontSize: 12 }} labelStyle={{ display: "none" }} formatter={(v: number) => `${v.toFixed(2)}€`} />
                <Line type="monotone" dataKey="value" stroke="url(#eq)" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <StatCard icon={<TrendingUp />} label="Winrate" value={`${winrate.toFixed(0)}%`} />
        <StatCard icon={<Target />} label="Avg RR" value={avgRR.toFixed(2)} />
        <StatCard icon={<Zap />} label="Beste Strategie" value={bestStrat} small />
        <StatCard icon={<Clock />} label="Trades" value={String(trades.length)} />
      </div>

      <div className="glass mt-4 rounded-3xl p-5">
        <p className="mb-3 text-xs uppercase tracking-wider text-muted-foreground">Heatmap (letzte 28 Tage)</p>
        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: 28 }).map((_, i) => {
            const day = new Date();
            day.setDate(day.getDate() - (27 - i));
            day.setHours(0, 0, 0, 0);
            const next = new Date(day); next.setDate(day.getDate() + 1);
            const dPnl = trades
              .filter((t) => { const d = new Date(t.traded_at); return d >= day && d < next; })
              .reduce((a, t) => a + (Number(t.pnl) || 0), 0);
            const intensity = Math.min(1, Math.abs(dPnl) / 200);
            const bg = dPnl === 0
              ? "oklch(0.22 0.01 240)"
              : dPnl > 0
              ? `oklch(0.78 0.18 155 / ${0.2 + intensity * 0.8})`
              : `oklch(0.65 0.22 22 / ${0.2 + intensity * 0.8})`;
            return <div key={i} className="aspect-square rounded-md" style={{ background: bg }} />;
          })}
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, small }: { icon: React.ReactNode; label: string; value: string; small?: boolean }) {
  return (
    <div className="glass rounded-3xl p-4">
      <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
        {icon}
      </div>
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`mt-0.5 font-bold ${small ? "text-base" : "text-2xl"}`}>{value}</p>
    </div>
  );
}
