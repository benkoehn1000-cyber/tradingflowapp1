import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Plus, TrendingUp, TrendingDown, Minus, Sparkles, ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { useSubscription, countTradesToday } from "@/hooks/use-subscription";
import { PaywallModal } from "@/components/PaywallModal";
import { UpgradeBanner } from "@/components/UpgradeBanner";

export const Route = createFileRoute("/_authenticated/journal")({ component: JournalPage });

type Trade = {
  id: string;
  title: string;
  asset: string | null;
  direction: "long" | "short" | null;
  outcome: "win" | "loss" | "breakeven" | null;
  pnl: number | null;
  rr: number | null;
  emotion: string | null;
  image_url: string | null;
  traded_at: string;
};

function JournalPage() {
  const navigate = useNavigate();
  const { data: sub } = useSubscription();
  const [paywall, setPaywall] = useState(false);
  const { data: trades = [], isLoading } = useQuery({
    queryKey: ["trades"],
    queryFn: async (): Promise<Trade[]> => {
      const { data, error } = await supabase
        .from("trades")
        .select("id,title,asset,direction,outcome,pnl,rr,emotion,image_url,traded_at")
        .order("traded_at", { ascending: false });
      if (error) throw error;
      return data as Trade[];
    },
  });

  const handleNew = async () => {
    if (sub?.isPro) {
      navigate({ to: "/journal/new" });
      return;
    }
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    const todayCount = await countTradesToday(userData.user.id);
    if (todayCount >= 1) {
      setPaywall(true);
    } else {
      navigate({ to: "/journal/new" });
    }
  };

  return (
    <div className="px-5 pt-14 pb-32">
      <div className="mb-3 flex justify-end">
        <UpgradeBanner />
      </div>
      <div className="mb-6 flex items-end justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Trading</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Journey</h1>
        </div>
        <button
          onClick={handleNew}
          className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground glow transition-transform active:scale-95"
        >
          <Plus className="h-5 w-5" strokeWidth={2.5} />
        </button>
      </div>
      <PaywallModal open={paywall} onClose={() => setPaywall(false)} reason="daily_limit" />

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-28 rounded-3xl glass shimmer" />
          ))}
        </div>
      ) : trades.length === 0 ? (
        <div className="glass mt-8 rounded-3xl p-8 text-center">
          <Sparkles className="mx-auto h-10 w-10 text-primary" />
          <p className="mt-4 text-sm font-medium">No trade documented yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Upload a chart screenshot — the AI will analyze it automatically.
          </p>
          <button
            onClick={handleNew}
            className="mt-5 inline-block rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
          >
            Add first trade
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {trades.map((t) => (
            <TradeCard key={t.id} trade={t} />
          ))}
        </div>
      )}
    </div>
  );
}

function TradeCard({ trade }: { trade: Trade }) {
  const pnl = trade.pnl ?? 0;
  const isWin = pnl > 0 || trade.outcome === "win";
  const isLoss = pnl < 0 || trade.outcome === "loss";
  const Icon = isWin ? TrendingUp : isLoss ? TrendingDown : Minus;
  const color = isWin ? "text-success" : isLoss ? "text-destructive" : "text-muted-foreground";
  const accent = isWin ? "bg-success/15" : isLoss ? "bg-destructive/15" : "bg-muted/30";
  const headline = trade.asset
    ? `${trade.asset}${trade.direction ? " · " + trade.direction[0].toUpperCase() + trade.direction.slice(1) : ""}`
    : trade.title;

  return (
    <Link
      to="/journal/$tradeId"
      params={{ tradeId: trade.id }}
      className="group block overflow-hidden rounded-3xl glass active:scale-[0.99] transition-transform"
    >
      <div className="flex items-center gap-4 p-4">
        {trade.image_url ? (
          <img src={trade.image_url} alt="" className="h-16 w-16 flex-shrink-0 rounded-2xl object-cover" />
        ) : (
          <div className={`flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-2xl ${accent}`}>
            <Icon className={`h-6 w-6 ${color}`} />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-base font-bold tracking-tight">{headline}</h3>
            {trade.direction && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                  trade.direction === "long" ? "bg-success/20 text-success" : "bg-destructive/20 text-destructive"
                }`}
              >
                {trade.direction}
              </span>
            )}
          </div>
          <p className={`mt-1 text-xl font-extrabold tabular-nums ${color}`}>
            {trade.pnl != null ? `${trade.pnl > 0 ? "+" : ""}${trade.pnl}€` : "—"}
          </p>
          <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
            {trade.rr != null && <span>RR {trade.rr}</span>}
            {trade.rr != null && <span>·</span>}
            <span>{new Date(trade.traded_at).toLocaleDateString("en-US", { day: "2-digit", month: "short" })}</span>
          </div>
        </div>
        <ArrowUpRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </div>
    </Link>
  );
}
