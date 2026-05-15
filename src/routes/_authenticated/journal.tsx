import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Plus, TrendingUp, TrendingDown, Minus, Sparkles } from "lucide-react";

export const Route = createFileRoute("/_authenticated/journal")({ component: JournalPage });

type Trade = {
  id: string;
  title: string;
  asset: string | null;
  outcome: "win" | "loss" | "breakeven" | null;
  pnl: number | null;
  rr: number | null;
  emotion: string | null;
  image_url: string | null;
  traded_at: string;
};

function JournalPage() {
  const { data: trades = [], isLoading } = useQuery({
    queryKey: ["trades"],
    queryFn: async (): Promise<Trade[]> => {
      const { data, error } = await supabase
        .from("trades")
        .select("id,title,asset,outcome,pnl,rr,emotion,image_url,traded_at")
        .order("traded_at", { ascending: false });
      if (error) throw error;
      return data as Trade[];
    },
  });

  return (
    <div className="px-5 pt-14">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Trading</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Journey</h1>
        </div>
        <Link
          to="/journal/new"
          className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground glow transition-transform active:scale-95"
        >
          <Plus className="h-5 w-5" strokeWidth={2.5} />
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-32 rounded-3xl glass shimmer" />
          ))}
        </div>
      ) : trades.length === 0 ? (
        <div className="glass mt-8 rounded-3xl p-8 text-center">
          <Sparkles className="mx-auto h-10 w-10 text-primary" />
          <p className="mt-4 text-sm font-medium">Noch kein Trade dokumentiert</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Lade einen Chart-Screenshot hoch — die AI analysiert ihn automatisch.
          </p>
          <Link
            to="/journal/new"
            className="mt-5 inline-block rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
          >
            Ersten Trade hinzufügen
          </Link>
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
  const Icon = trade.outcome === "win" ? TrendingUp : trade.outcome === "loss" ? TrendingDown : Minus;
  const color =
    trade.outcome === "win" ? "text-success" : trade.outcome === "loss" ? "text-destructive" : "text-muted-foreground";
  return (
    <div className="glass overflow-hidden rounded-3xl">
      <div className="flex gap-4 p-4">
        {trade.image_url ? (
          <img src={trade.image_url} alt="" className="h-20 w-20 flex-shrink-0 rounded-2xl object-cover" />
        ) : (
          <div className="flex h-20 w-20 flex-shrink-0 items-center justify-center rounded-2xl bg-secondary">
            <Icon className={`h-6 w-6 ${color}`} />
          </div>
        )}
        <div className="flex-1 overflow-hidden">
          <div className="flex items-center gap-2">
            <h3 className="truncate font-semibold">{trade.title}</h3>
            {trade.asset && (
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                {trade.asset}
              </span>
            )}
          </div>
          {trade.emotion && (
            <p className="mt-0.5 text-xs text-muted-foreground">{trade.emotion}</p>
          )}
          <div className="mt-2 flex items-center gap-3 text-xs">
            <span className={`flex items-center gap-1 font-semibold ${color}`}>
              <Icon className="h-3 w-3" />
              {trade.pnl != null ? `${trade.pnl > 0 ? "+" : ""}${trade.pnl}€` : "—"}
            </span>
            {trade.rr != null && (
              <span className="text-muted-foreground">RR {trade.rr}</span>
            )}
            <span className="ml-auto text-muted-foreground">
              {new Date(trade.traded_at).toLocaleDateString("de-DE", { day: "2-digit", month: "short" })}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
