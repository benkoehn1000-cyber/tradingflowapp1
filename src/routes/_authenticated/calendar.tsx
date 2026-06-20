import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, ChevronLeft, ChevronRight, TrendingUp, TrendingDown, Minus } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

export const Route = createFileRoute("/_authenticated/calendar")({
  component: CalendarPage,
});

type Trade = {
  id: string;
  title: string;
  asset: string | null;
  direction: string | null;
  pnl: number | null;
  outcome: string | null;
  traded_at: string;
};

type Profile = { active_account_id: string | null };
type Account = { id: string; currency: string | null };

const CURRENCY_SYMBOL = (c: string) =>
  c === "USD" ? "$" : c === "GBP" ? "£" : c === "JPY" ? "¥" : c === "CHF" ? "Fr" : "€";

function ymd(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function compactMoney(n: number, sym: string) {
  const abs = Math.abs(n);
  const sign = n < 0 ? "−" : n > 0 ? "+" : "";
  if (abs >= 1000) return `${sign}${sym}${(abs / 1000).toFixed(abs >= 10000 ? 0 : 1)}K`;
  return `${sign}${sym}${abs.toFixed(0)}`;
}

function CalendarPage() {
  const navigate = useNavigate();
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const { data: profile } = useQuery({
    queryKey: ["profile", "activeAccount"],
    queryFn: async (): Promise<Profile | null> => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return null;
      const { data } = await supabase
        .from("profiles")
        .select("active_account_id")
        .eq("id", u.user.id)
        .maybeSingle();
      return (data as Profile) ?? null;
    },
  });

  const { data: account } = useQuery({
    queryKey: ["account", profile?.active_account_id ?? "none"],
    enabled: !!profile?.active_account_id,
    queryFn: async (): Promise<Account | null> => {
      const { data } = await supabase
        .from("accounts")
        .select("id,currency")
        .eq("id", profile!.active_account_id!)
        .maybeSingle();
      return (data as Account) ?? null;
    },
  });

  const sym = CURRENCY_SYMBOL(account?.currency ?? "EUR");

  const monthStart = useMemo(() => new Date(cursor.getFullYear(), cursor.getMonth(), 1), [cursor]);
  const monthEnd = useMemo(
    () => new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1),
    [cursor],
  );

  // Fetch from grid start so weekly summaries cover full weeks
  const gridStart = useMemo(() => {
    const first = new Date(monthStart);
    const offset = first.getDay(); // Sun=0
    const s = new Date(first);
    s.setDate(first.getDate() - offset);
    return s;
  }, [monthStart]);
  const gridEnd = useMemo(() => {
    const e = new Date(gridStart);
    e.setDate(gridStart.getDate() + 42);
    return e;
  }, [gridStart]);

  const { data: trades = [] } = useQuery({
    queryKey: ["trades", "calendar", account?.id ?? "none", ymd(gridStart)],
    enabled: !!account?.id,
    queryFn: async (): Promise<Trade[]> => {
      const { data } = await supabase
        .from("trades")
        .select("id,title,asset,direction,pnl,outcome,traded_at")
        .eq("account_id", account!.id)
        .gte("traded_at", gridStart.toISOString())
        .lt("traded_at", gridEnd.toISOString())
        .order("traded_at", { ascending: true });
      return (data as Trade[]) ?? [];
    },
  });

  const byDay = useMemo(() => {
    const map = new Map<string, Trade[]>();
    for (const t of trades) {
      const key = ymd(new Date(t.traded_at));
      const arr = map.get(key) ?? [];
      arr.push(t);
      map.set(key, arr);
    }
    return map;
  }, [trades]);

  // weeks rows (Sun..Sat)
  const weeks = useMemo(() => {
    const rows: Date[][] = [];
    for (let w = 0; w < 6; w++) {
      const row: Date[] = [];
      for (let d = 0; d < 7; d++) {
        const day = new Date(gridStart);
        day.setDate(gridStart.getDate() + w * 7 + d);
        row.push(day);
      }
      // only keep weeks that contain at least one day from the current month
      if (row.some((d) => d.getMonth() === cursor.getMonth())) rows.push(row);
    }
    return rows;
  }, [gridStart, cursor]);


  // Month totals (only days inside the actual month)
  const monthStats = useMemo(() => {
    let pnl = 0;
    let count = 0;
    const activeDays = new Set<string>();
    for (const [k, arr] of byDay.entries()) {
      const d = new Date(k + "T00:00:00");
      if (d.getMonth() !== cursor.getMonth() || d.getFullYear() !== cursor.getFullYear()) continue;
      const real = arr.filter(
        (t) => !(t.asset == null && t.direction == null && t.outcome == null && t.pnl == null),
      );
      if (real.length === 0) continue;
      activeDays.add(k);
      for (const t of real) {
        pnl += Number(t.pnl) || 0;
        count++;
      }
    }
    return { pnl, count, days: activeDays.size };
  }, [byDay, cursor]);


  const todayKey = ymd(new Date());
  const monthLabel = cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  const goToThisMonth = () => {
    const n = new Date();
    setCursor(new Date(n.getFullYear(), n.getMonth(), 1));
  };

  const selectedTrades = selectedDay ? byDay.get(selectedDay) ?? [] : [];
  const selectedPnl = selectedTrades.reduce((s, t) => s + (Number(t.pnl) || 0), 0);
  const selectedLabel = selectedDay
    ? new Date(selectedDay + "T00:00:00").toLocaleDateString(undefined, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

  const fmt = (n: number) =>
    `${n >= 0 ? "+" : "−"}${sym}${Math.abs(n).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

  return (
    <div className="min-h-screen px-4 pt-12 pb-32">
      {/* Header */}
      <div className="mb-5 flex items-center gap-3">
        <button
          onClick={() => navigate({ to: "/dashboard" })}
          aria-label="Back"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-secondary/40 text-muted-foreground transition active:scale-95"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="flex-1">
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Trading Kalender</p>
          <h1 className="text-xl font-bold tracking-tight">Performance</h1>
        </div>
      </div>

      {/* Month nav row */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 rounded-2xl border border-white/10 bg-card/60 px-2 py-1.5">
          <button
            onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
            className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-white/5"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[110px] text-center text-[13px] font-semibold capitalize">{monthLabel}</span>
          <button
            onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
            className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-white/5"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <button
          onClick={goToThisMonth}
          className="rounded-full border border-white/10 bg-secondary/40 px-3 py-1.5 text-[11px] font-semibold text-muted-foreground transition active:scale-95 hover:text-foreground"
        >
          Heute
        </button>
      </div>

      {/* Monthly stats card */}
      <div className="mb-4 flex items-center justify-between rounded-2xl border border-white/10 bg-card/60 px-4 py-3">
        <div>
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Monthly stats</p>
          <p
            className={`text-lg font-bold tabular-nums ${
              monthStats.pnl > 0
                ? "text-success"
                : monthStats.pnl < 0
                  ? "text-destructive"
                  : "text-foreground"
            }`}
          >
            {fmt(monthStats.pnl)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Aktive Tage</p>
          <p className="text-lg font-bold tabular-nums">
            {monthStats.days}
            <span className="ml-1 text-xs font-medium text-muted-foreground">/ {monthStats.count}T</span>
          </p>
        </div>
      </div>

      {/* Weekday header — 7 days + week column */}
      <div className="mb-1 grid grid-cols-[repeat(7,minmax(0,1fr))_42px] gap-1 px-0.5">
        {["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"].map((d) => (
          <div
            key={d}
            className="text-center text-[9px] font-semibold uppercase tracking-wider text-muted-foreground"
          >
            {d}
          </div>
        ))}
        <div className="text-center text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">
          Wk
        </div>
      </div>

      {/* Calendar grid */}
      <div className="space-y-1">
        {weeks.map((row, wi) => {
          // weekly summary
          let weekPnl = 0;
          const weekActive = new Set<string>();
          for (const d of row) {
            if (d.getMonth() !== cursor.getMonth()) continue;
            const k = ymd(d);
            const arr = byDay.get(k);
            if (arr && arr.length) {
              const real = arr.filter(
                (t) => !(t.asset == null && t.direction == null && t.outcome == null && t.pnl == null),
              );
              if (real.length === 0) continue;
              weekActive.add(k);
              for (const t of real) weekPnl += Number(t.pnl) || 0;
            }
          }


          return (
            <div key={wi} className="grid grid-cols-[repeat(7,minmax(0,1fr))_42px] gap-1">
              {row.map((day) => {
                const key = ymd(day);
                const inMonth = day.getMonth() === cursor.getMonth();

                if (!inMonth) {
                  return <div key={key} className="aspect-square" />;
                }

                const dayTrades = byDay.get(key) ?? [];
                const realTrades = dayTrades.filter(
                  (t) => !(t.asset == null && t.direction == null && t.outcome == null && t.pnl == null),
                );
                const pnl = realTrades.reduce((s, t) => s + (Number(t.pnl) || 0), 0);
                const wins = realTrades.filter((t) => (Number(t.pnl) || 0) > 0).length;
                const winRate = realTrades.length ? (wins / realTrades.length) * 100 : 0;
                const isToday = key === todayKey;
                const hasTrades = realTrades.length > 0;
                const hasOnlyNoTrade = !hasTrades && dayTrades.length > 0;

                const tone = !hasTrades
                  ? hasOnlyNoTrade
                    ? "border-white/10 bg-muted/30"
                    : "border-white/5 bg-card/30"
                  : pnl > 0
                    ? "border-success/30 bg-success/10"
                    : pnl < 0
                      ? "border-destructive/30 bg-destructive/10"
                      : "border-orange-500/30 bg-orange-500/10";

                return (
                  <button
                    key={key}
                    onClick={() => setSelectedDay(key)}
                    className={`relative flex aspect-square flex-col rounded-lg border p-1 text-left transition active:scale-95 ${tone} ${
                      isToday ? "ring-1 ring-primary" : ""
                    }`}
                  >
                    <span
                      className={`text-[9px] font-semibold leading-none tabular-nums ${
                        isToday ? "text-primary" : "text-muted-foreground"
                      }`}
                    >
                      {day.getDate()}
                    </span>
                    {hasTrades && (
                      <div className="mt-auto flex flex-col gap-0">
                        <span
                          className={`truncate text-[10px] font-bold leading-tight tabular-nums ${
                            pnl > 0
                              ? "text-success"
                              : pnl < 0
                                ? "text-destructive"
                                : "text-foreground"
                          }`}
                        >
                          {compactMoney(pnl, sym)}
                        </span>
                        <span className="text-[8px] leading-tight text-muted-foreground">
                          {realTrades.length}T · {winRate.toFixed(0)}%
                        </span>
                      </div>
                    )}
                  </button>
                );

              })}


              {/* Week summary column */}
              <div
                className={`flex aspect-square flex-col items-center justify-center rounded-lg border p-1 text-center ${
                  weekActive.size === 0
                    ? "border-white/5 bg-card/20"
                    : weekPnl > 0
                      ? "border-success/30 bg-success/10"
                      : weekPnl < 0
                        ? "border-destructive/30 bg-destructive/10"
                        : "border-orange-500/30 bg-orange-500/10"
                }`}
              >
                <span className="text-[8px] font-semibold uppercase tracking-wider text-muted-foreground">
                  W{wi + 1}
                </span>
                <span
                  className={`text-[10px] font-bold leading-tight tabular-nums ${
                    weekPnl > 0
                      ? "text-success"
                      : weekPnl < 0
                        ? "text-destructive"
                        : "text-foreground"
                  }`}
                >
                  {weekActive.size > 0 ? compactMoney(weekPnl, sym) : `${sym}0`}
                </span>
                <span className="text-[8px] leading-tight text-muted-foreground">
                  {weekActive.size}d
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="mt-5 flex items-center justify-center gap-3 text-[10px] text-muted-foreground flex-wrap">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-success/60" /> Gewinn
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-destructive/60" /> Verlust
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-orange-500/60" /> Breakeven
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm border border-white/20 bg-card/60" /> Kein Trade
        </span>
      </div>

      {/* Day detail sheet */}
      <Sheet open={!!selectedDay} onOpenChange={(o) => !o && setSelectedDay(null)}>
        <SheetContent
          side="bottom"
          className="rounded-t-3xl border-white/10 bg-card/95 px-5 pb-8 pt-5 backdrop-blur-xl"
        >
          <SheetHeader className="text-left">
            <SheetTitle className="text-lg font-bold capitalize">{selectedLabel}</SheetTitle>
          </SheetHeader>
          <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
            <span>{selectedTrades.length} Trades</span>
            <span
              className={`font-semibold tabular-nums ${
                selectedPnl > 0
                  ? "text-success"
                  : selectedPnl < 0
                    ? "text-destructive"
                    : "text-foreground"
              }`}
            >
              {fmt(selectedPnl)}
            </span>
          </div>
          <div className="mt-4 max-h-[55vh] space-y-2 overflow-y-auto pr-1">
            {selectedTrades.map((t) => {
              const isBe = t.outcome === "breakeven";
              const isWin = !isBe && (Number(t.pnl) || 0) > 0;
              const isLoss = !isBe && (Number(t.pnl) || 0) < 0;
              return (
                <Link
                  key={t.id}
                  to="/journal/$tradeId"
                  params={{ tradeId: t.id }}
                  onClick={() => setSelectedDay(null)}
                  className="flex items-center gap-3 rounded-2xl border border-white/10 bg-secondary/40 px-3.5 py-3 transition active:scale-[0.98]"
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                      isWin
                        ? "bg-success/15 text-success"
                        : isLoss
                          ? "bg-destructive/15 text-destructive"
                          : isBe
                            ? "bg-orange-500/15 text-orange-500"
                            : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    {isWin ? (
                      <TrendingUp className="h-4 w-4" />
                    ) : isLoss ? (
                      <TrendingDown className="h-4 w-4" />
                    ) : (
                      <Minus className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{t.title}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {[t.asset, t.direction].filter(Boolean).join(" · ") || "—"}
                    </p>
                  </div>
                  {t.pnl != null && (
                    <span
                      className={`shrink-0 text-sm font-bold tabular-nums ${
                        isWin ? "text-success" : isLoss ? "text-destructive" : isBe ? "text-orange-500" : "text-muted-foreground"
                      }`}
                    >
                      {fmt(Number(t.pnl) || 0)}
                    </span>
                  )}

                </Link>
              );
            })}
            {selectedTrades.length === 0 && (
              <div className="flex flex-col items-center gap-3 py-6">
                <p className="text-sm text-muted-foreground">Keine Trades an diesem Tag</p>
                <Link
                  to="/journal/new"
                  onClick={() => setSelectedDay(null)}
                  className="rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition active:scale-95"
                >
                  + Trade hinzufügen
                </Link>
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
