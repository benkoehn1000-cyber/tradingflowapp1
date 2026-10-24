import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Sparkles,
  ArrowUpRight,
  ChevronDown,
  Calendar as CalendarIcon,
  X,
  ArrowDownUp,
  Plus,
  AlertCircle,
} from "lucide-react";
import { openPaywall, useSubscription } from "@/hooks/use-subscription";
import { TradingCalendar } from "@/components/TradingCalendar";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { removeTruncatedWords } from "@/lib/utils";
import { useAccountCurrency } from "@/hooks/use-account-currency";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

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
  emotion_audio_url: string | null;
  notes: string | null;
  notes_audio_url: string | null;
  image_url: string | null;
  traded_at: string;
};

type SortKey =
  | "newest"
  | "oldest"
  | "biggest_win"
  | "biggest_loss"
  | "wins_only"
  | "losses_only"
  | "breakeven_only"
  | "no_trade_only";

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: "newest", label: "journal.sort.newest" },
  { key: "oldest", label: "journal.sort.oldest" },
  { key: "biggest_win", label: "journal.sort.biggestWin" },
  { key: "biggest_loss", label: "journal.sort.biggestLoss" },
  { key: "wins_only", label: "journal.sort.winsOnly" },
  { key: "losses_only", label: "journal.sort.lossesOnly" },
  { key: "breakeven_only", label: "journal.sort.breakevenOnly" },
  { key: "no_trade_only", label: "journal.sort.noTradeOnly" },
];

const INITIAL_VISIBLE = 3;

function JournalPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { canAddTrade } = useSubscription();
  const [tab, setTab] = useState<"trades" | "calendar">("trades");
  const [expanded, setExpanded] = useState(false);
  const [dateFilter, setDateFilter] = useState<string>("");
  const [sort, setSort] = useState<SortKey>("newest");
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
        .select("id,title,asset,direction,outcome,pnl,rr,emotion,emotion_audio_url,notes,notes_audio_url,image_url,traded_at")
        .eq("account_id", activeAccountId!)
        .order("traded_at", { ascending: false });
      if (error) throw error;
      return data as Trade[];
    },
  });

  const processed = useMemo(() => {
    let arr = [...trades];
    if (dateFilter) {
      arr = arr.filter((t) => t.traded_at.slice(0, 10) === dateFilter);
    }
    const isNoTrade = (t: Trade) => !t.asset && !t.direction && t.outcome == null && t.pnl == null;
    switch (sort) {
      case "oldest":
        arr.sort((a, b) => +new Date(a.traded_at) - +new Date(b.traded_at));
        break;
      case "biggest_win":
        arr.sort((a, b) => (b.pnl ?? -Infinity) - (a.pnl ?? -Infinity));
        break;
      case "biggest_loss":
        arr.sort((a, b) => (a.pnl ?? Infinity) - (b.pnl ?? Infinity));
        break;
      case "wins_only":
        arr = arr.filter((t) => t.outcome === "win" || (t.pnl ?? 0) > 0);
        break;
      case "losses_only":
        arr = arr.filter((t) => t.outcome === "loss" || (t.pnl ?? 0) < 0);
        break;
      case "breakeven_only":
        arr = arr.filter((t) => t.outcome === "breakeven");
        break;
      case "no_trade_only":
        arr = arr.filter(isNoTrade);
        break;
      case "newest":
      default:
        arr.sort((a, b) => +new Date(b.traded_at) - +new Date(a.traded_at));
        break;
    }
    return arr;
  }, [trades, dateFilter, sort]);

  const visibleTrades = expanded ? processed : processed.slice(0, INITIAL_VISIBLE);
  const hiddenCount = Math.max(0, processed.length - INITIAL_VISIBLE);
  const activeSortKey = SORT_OPTIONS.find((s) => s.key === sort)?.label;
  const activeSortLabel = activeSortKey ? t(activeSortKey) : t("journal.sortLabel");
  const hasFilters = !!dateFilter || sort !== "newest";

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
        <div className="glass mt-8 rounded-3xl border border-dashed border-border/50 bg-card/30 p-8 text-center">
          <button
            type="button"
            onClick={handleNew}
            className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 transition-all active:scale-95"
            aria-label="Add first trade"
          >
            <Plus className="h-7 w-7" strokeWidth={2.5} />
          </button>
          <p className="text-base font-semibold text-foreground/90">No trade documented yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Upload a chart screenshot — the AI will analyze it automatically.
          </p>
        </div>
      ) : (
        <>
          {/* Filter bar */}
          <div className="mb-4 flex items-center justify-between gap-2">
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className={`relative flex h-11 w-[170px] shrink-0 items-center justify-center gap-2 rounded-full border px-10 text-sm font-medium transition active:scale-95 ${
                    dateFilter
                      ? "border-primary/40 bg-primary/15 text-primary"
                      : "border-white/10 bg-card/60 text-muted-foreground"
                  }`}
                >
                  <CalendarIcon className="absolute left-3.5 h-4 w-4" />
                  <span className="truncate uppercase tracking-wider">
                    {dateFilter
                      ? new Date(dateFilter + "T00:00:00").toLocaleDateString(undefined, {
                          day: "2-digit",
                          month: "short",
                        })
                      : t("journal.dateLabel", "Datum")}
                  </span>
                  {dateFilter && (
                    <span
                      role="button"
                      aria-label={t("journal.clearDate")}
                      onClick={(e) => {
                        e.stopPropagation();
                        setDateFilter("");
                      }}
                      className="absolute right-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary/20 text-primary"
                    >
                      <X className="h-3 w-3" />
                    </span>
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="start"
                className="w-auto rounded-3xl border-white/10 bg-card/95 p-2 backdrop-blur-xl"
              >
                <Calendar
                  mode="single"
                  selected={dateFilter ? new Date(dateFilter + "T00:00:00") : undefined}
                  onSelect={(d) => {
                    if (!d) return setDateFilter("");
                    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
                    setDateFilter(iso);
                    setExpanded(false);
                  }}
                  className="pointer-events-auto"
                  classNames={{
                    today: "rounded-xl bg-primary/15 text-primary font-semibold",
                    day: "group/day relative aspect-square h-full w-full select-none p-0 text-center",
                  }}
                  modifiersClassNames={{
                    selected: "!bg-primary !text-primary-foreground rounded-xl",
                  }}
                />
              </PopoverContent>
            </Popover>

            <div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    className={`flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition active:scale-95 ${
                      sort !== "newest"
                        ? "border-primary/40 bg-primary/15 text-primary"
                        : "border-white/10 bg-card/60 text-muted-foreground"
                    }`}
                  >
                    <ArrowDownUp className="h-4 w-4" />
                    <span className="max-w-[80px] truncate">
                      {sort === "newest" ? t("journal.sortLabel") : activeSortLabel}
                    </span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {t("journal.sortFilter")}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {SORT_OPTIONS.map((opt) => (
                    <DropdownMenuItem
                      key={opt.key}
                      onClick={() => {
                        setSort(opt.key);
                        setExpanded(false);
                      }}
                      className={sort === opt.key ? "font-semibold text-primary" : ""}
                    >
                      {t(opt.label)}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {processed.length === 0 ? (
            <div className="glass mt-4 rounded-3xl p-8 text-center">
              <p className="text-sm font-medium">{t("journal.noTradesFound")}</p>
              <p className="mt-1 text-xs text-muted-foreground">{t("journal.adjustFilters")}</p>
              {hasFilters && (
                <button
                  onClick={() => {
                    setDateFilter("");
                    setSort("newest");
                  }}
                  className="mt-4 inline-block rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
                >
                  {t("journal.resetFilters")}
                </button>
              )}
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
                  {expanded ? t("goals.showLess") : t("goals.showMore", { n: hiddenCount })}
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`}
                  />
                </button>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

function TradeCard({ trade }: { trade: Trade }) {
  const { symbol: cur } = useAccountCurrency();
  const pnl = trade.pnl ?? 0;
  const isNoTrade = !trade.asset && !trade.direction && trade.outcome == null && trade.pnl == null;
  // Balance adjustments (payouts) have no asset/direction/outcome but do carry an amount.
  const isAdjustment =
    !isNoTrade && !trade.asset && !trade.direction && trade.outcome == null && trade.pnl != null;

  if (isAdjustment) {
    return (
      <Link
        to="/journal/$tradeId"
        params={{ tradeId: trade.id }}
        className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-muted/30 px-4 py-3 backdrop-blur-xl transition-transform active:scale-[0.99]"
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-bold tracking-tight">
            {removeTruncatedWords(trade.title) || "Payout"}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {new Date(trade.traded_at).toLocaleDateString("en-US", {
              day: "2-digit",
              month: "short",
            })}
          </p>
        </div>
        <span
          className={`shrink-0 text-base font-extrabold tabular-nums ${pnl < 0 ? "text-destructive" : "text-success"}`}
        >
          {pnl < 0 ? "−" : "+"}
          {cur}
          {Math.abs(pnl).toLocaleString("en-US", { maximumFractionDigits: 2 })}
        </span>
      </Link>
    );
  }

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
  const outcomeLabel = isWin ? "Win" : isLoss ? "Loss" : isBreakeven ? "BE" : "No Trade";
  const outcomeChip = isWin
    ? "bg-success/25 text-success"
    : isLoss
      ? "bg-destructive/25 text-destructive"
      : isBreakeven
        ? "bg-orange-500/25 text-orange-500"
        : "bg-white/10 text-muted-foreground";

  const headline = trade.asset
    ? `${removeTruncatedWords(trade.asset)}${trade.direction ? " · " + trade.direction[0].toUpperCase() + trade.direction.slice(1) : ""}`
    : removeTruncatedWords(trade.title);

  const missingNotes = !trade.notes?.trim() && !trade.notes_audio_url;
  const missingEmotion = !trade.emotion?.trim() && !trade.emotion_audio_url;
  const missingMemo = !isNoTrade && (missingNotes || missingEmotion);



  return (
    <Link
      to="/journal/$tradeId"
      params={{ tradeId: trade.id }}
      className={`group relative block overflow-hidden rounded-3xl border ${cardBg} backdrop-blur-xl active:scale-[0.99] transition-transform`}
    >
      <div className="flex items-center gap-4 p-4">
        {trade.image_url ? (
          <img
            src={trade.image_url}
            alt=""
            className="h-16 w-16 flex-shrink-0 rounded-2xl object-cover"
          />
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
                  trade.direction === "long"
                    ? "bg-success/25 text-success"
                    : "bg-destructive/25 text-destructive"
                }`}
              >
                {trade.direction}
              </span>
            )}
            <span
              className={`inline-flex min-w-[56px] justify-center rounded-full px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider ${outcomeChip}`}
            >
              {outcomeLabel}
            </span>
          </div>
          {!isNoTrade && (
            <p className={`mt-1 text-xl font-extrabold tabular-nums ${color}`}>
              {trade.pnl != null
                ? `${trade.pnl > 0 ? "+" : trade.pnl < 0 ? "−" : ""}${cur}${Math.abs(trade.pnl)}`
                : "—"}
            </p>
          )}
          <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
            {trade.rr != null && <span>RR {trade.rr}</span>}
            {trade.rr != null && <span>·</span>}
            <span>
              {new Date(trade.traded_at).toLocaleDateString("en-US", {
                day: "2-digit",
                month: "short",
              })}
            </span>
          </div>
        </div>
        <ArrowUpRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </div>
      {missingMemo && (
        <span
          className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-full shadow-[0_0_18px_-6px_var(--warning)]"
          aria-label="Memo missing"
        >
          <span className="memo-ring-pulse absolute inset-0 rounded-full border-2 border-warning/60" />
          <AlertCircle className="h-6 w-6 text-warning" />
        </span>
      )}
    </Link>
  );
}
