import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { TrendingUp, TrendingDown, Minus, Sparkles, ArrowUpRight, ChevronDown } from "lucide-react";
import { openPaywall, useSubscription } from "@/hooks/use-subscription";
import { TradingCalendar } from "@/components/TradingCalendar";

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

const INITIAL_VISIBLE = 4;

function JournalPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { canAddTrade } = useSubscription();
  const [tab, setTab] = useState<"trades" | "calendar">("trades");
  const [expanded, setExpanded] = useState(false);
  const handleNew = () => (canAddTrade ? navigate({ to: "/journal/new" }) : openPaywall("trades"));

  const { data: activeAccountId } = useQuery({
    queryKey: ["profile", "activeAccountId"],
    queryFn: async (): Promise<string | null> => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return null;
      const { data } = await supabase
        .from("profiles")
        .select("active_account_id")
        .eq("id", u.user.id)
        .maybeSingle();
      return data?.active_account_id ?? null;
    },
  });

  const { data: trades = [], isLoading } = useQuery({
    queryKey: ["trades", "byAccount", activeAccountId ?? "none"],
    enabled: !!activeAccountId,
    queryFn: async (): Promise<Trade[]> => {
      const { data, error } = await supabase
        .from("trades")
        .select("id,title,asset,direction,outcome,pnl,rr,emotion,image_url,traded_at")
        .eq("account_id", activeAccountId!)
        .order("traded_at", { ascending: false });
      if (error) throw error;
      return data as Trade[];
    },
  });

  const visibleTrades = expanded ? trades : trades.slice(0, INITIAL_VISIBLE);
  const hiddenCount = Math.max(0, trades.length - INITIAL_VISIBLE);

  return (
    <div className="px-5 pt-14 pb-32">
      <div className="mb-6">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Trading</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">{t("journal.title")}</h1>
      </div>

      {/* Tabs */}
      <div className="mb-5 glass flex rounded-full p-1">
        <button
          onClick={() => setTab("trades")}
          className={`flex-1 rounded-full px-4 py-2 text-xs font-semibold transition-all ${tab === "trades" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
        >
          Trades
        </button>
        <button
          onClick={() => setTab("calendar")}
          className={`flex-1 rounded-full px-4 py-2 text-xs font-semibold transition-all ${tab === "calendar" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
        >
          Kalender
        </button>
      </div>

      {tab === "calendar" ? (
        <TradingCalendar />
      ) : isLoading ? (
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
        <>
          <div className="space-y-3">
            {visibleTrades.map((t) => (
              <TradeCard key={t.id} trade={t} />
            ))}
          </div>
          {hiddenCount > 0 && (
            <button
              onClick={() => setExpanded((e) => !e)}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-white/10 bg-card/60 px-5 py-3 text-xs font-semibold text-muted-foreground transition active:scale-[0.98] hover:text-foreground"
            >
              {expanded ? "Weniger anzeigen" : `${hiddenCount} weitere anzeigen`}
              <ChevronDown
                className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`}
              />
            </button>
          )}
        </>
      )}
    </div>
  );
}

function TradeCard({ trade }: { trade: Trade }) {
  const pnl = trade.pnl ?? 0;
  const isNoTrade =
    !trade.asset && !trade.direction && trade.outcome == null && trade.pnl == null;
  const isBreakeven = !isNoTrade && trade.outcome === "breakeven";
  const isWin = !isNoTrade && !isBreakeven && (pnl > 0 || trade.outcome === "win");
  const isLoss = !isNoTrade && !isBreakeven && (pnl < 0 || trade.outcome === "loss");

  const Icon = isWin ? TrendingUp : isLoss ? TrendingDown : Minus;
  const color = isWin
    ? "text-success"
    : isLoss
      ? "text-destructive"
      : isBreakeven
        ? "text-orange-500"
        : "text-muted-foreground";
  const iconBg = isWin
    ? "bg-success/25"
    : isLoss
      ? "bg-destructive/25"
      : isBreakeven
        ? "bg-orange-500/25"
        : "bg-white/10";
  const cardBg = isWin
    ? "border-success/30 bg-success/15"
    : isLoss
      ? "border-destructive/30 bg-destructive/15"
      : isBreakeven
        ? "border-orange-500/30 bg-orange-500/15"
        : "border-white/10 bg-muted/30";
  const outcomeLabel = isWin ? "Win" : isLoss ? "Loss" : isBreakeven ? "Breakeven" : "No Trade";
  const outcomeChip = isWin
    ? "bg-success/25 text-success"
    : isLoss
      ? "bg-destructive/25 text-destructive"
      : isBreakeven
        ? "bg-orange-500/25 text-orange-500"
        : "bg-white/10 text-muted-foreground";

  const headline = trade.asset
    ? `${trade.asset}${trade.direction ? " · " + trade.direction[0].toUpperCase() + trade.direction.slice(1) : ""}`
    : trade.title;

  return (
    <Link
      to="/journal/$tradeId"
      params={{ tradeId: trade.id }}
      className={`group block overflow-hidden rounded-3xl border ${cardBg} backdrop-blur-xl active:scale-[0.99] transition-transform`}
    >
      <div className="flex items-center gap-4 p-4">
        {trade.image_url ? (
          <img src={trade.image_url} alt="" className="h-16 w-16 flex-shrink-0 rounded-2xl object-cover" />
        ) : (
          <div
            className={`flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-2xl ${iconBg}`}
          >
            <Icon className={`h-6 w-6 ${color}`} />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-base font-bold tracking-tight">{headline}</h3>
            {trade.direction && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                  trade.direction === "long" ? "bg-success/25 text-success" : "bg-destructive/25 text-destructive"
                }`}
              >
                {trade.direction}
              </span>
            )}
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${outcomeChip}`}
            >
              {outcomeLabel}
            </span>
          </div>
          {!isNoTrade && (
            <p className={`mt-1 text-xl font-extrabold tabular-nums ${color}`}>
              {trade.pnl != null ? `${trade.pnl > 0 ? "+" : ""}${trade.pnl}€` : "—"}
            </p>
          )}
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
