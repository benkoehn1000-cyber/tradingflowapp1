import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, ChevronLeft, ChevronRight, TrendingUp, TrendingDown } from "lucide-react";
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

  const currencySymbol = CURRENCY_SYMBOL(account?.currency ?? "EUR");

  // fetch trades for the visible month
  const monthStart = useMemo(() => new Date(cursor.getFullYear(), cursor.getMonth(), 1), [cursor]);
  const monthEnd = useMemo(
    () => new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1),
    [cursor],
  );

  const { data: trades = [] } = useQuery({
    queryKey: ["trades", "calendar", account?.id ?? "none", ymd(monthStart)],
    enabled: !!account?.id,
    queryFn: async (): Promise<Trade[]> => {
      const { data } = await supabase
        .from("trades")
        .select("id,title,asset,direction,pnl,outcome,traded_at")
        .eq("account_id", account!.id)
        .gte("traded_at", monthStart.toISOString())
        .lt("traded_at", monthEnd.toISOString())
        .order("traded_at", { ascending: true });
      return (data as Trade[]) ?? [];
    },
  });

  // group by local day key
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

  // month totals
  const monthPnl = useMemo(
    () => trades.reduce((s, t) => s + (Number(t.pnl) || 0), 0),
    [trades],
  );

  // build grid: weeks starting Monday
  const weeks = useMemo(() => {
    const first = new Date(monthStart);
    // jsDay: 0=Sun..6=Sat; we want Monday first
    const offset = (first.getDay() + 6) % 7;
    const gridStart = new Date(first);
    gridStart.setDate(first.getDate() - offset);
    const rows: Date[][] = [];
    for (let w = 0; w < 6; w++) {
      const row: Date[] = [];
      for (let d = 0; d < 7; d++) {
        const day = new Date(gridStart);
        day.setDate(gridStart.getDate() + w * 7 + d);
        row.push(day);
      }
      rows.push(row);
    }
    return rows;
  }, [monthStart]);

  const monthLabel = cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const todayKey = ymd(new Date());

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
    `${n >= 0 ? "+" : "−"}${currencySymbol}${Math.abs(n).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

  return (
    <div className="min-h-screen px-5 pt-12 pb-32">
      {/* Header */}
      <div className="mb-5 flex items-center gap-3">
        <button
          onClick={() => navigate({ to: "/dashboard" })}
          aria-label="Back"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-secondary/40 text-muted-foreground transition active:scale-95"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div>
          <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Trading Kalender</p>
          <h1 className="text-2xl font-bold tracking-tight">Performance</h1>
        </div>
      </div>

      {/* Month nav */}
      <div className="mb-4 flex items-center justify-between rounded-2xl border border-white/10 bg-card/60 px-3 py-2.5">
        <button
          onClick={() =>
            setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))
          }
          className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/5"
          aria-label="Previous month"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="text-center">
          <p className="text-sm font-semibold capitalize">{monthLabel}</p>
          <p
            className={`text-[11px] font-medium tabular-nums ${
              monthPnl > 0 ? "text-success" : monthPnl < 0 ? "text-destructive" : "text-muted-foreground"
            }`}
          >
            {trades.length} Trades · {fmt(monthPnl)}
          </p>
        </div>
        <button
          onClick={() =>
            setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))
          }
          className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/5"
          aria-label="Next month"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Weekday header */}
      <div className="mb-1.5 grid grid-cols-7 gap-1.5 px-0.5">
        {["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((d) => (
          <div key={d} className="text-center text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {d}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-1.5">
        {weeks.flat().map((day) => {
          const key = ymd(day);
          const inMonth = day.getMonth() === cursor.getMonth();
          const dayTrades = byDay.get(key) ?? [];
          const pnl = dayTrades.reduce((s, t) => s + (Number(t.pnl) || 0), 0);
          const isToday = key === todayKey;
          const hasTrades = dayTrades.length > 0;

          const tone =
            !hasTrades
              ? "border-white/5 bg-card/30"
              : pnl > 0
                ? "border-success/40 bg-success/15"
                : pnl < 0
                  ? "border-destructive/40 bg-destructive/15"
                  : "border-white/10 bg-card/60";

          return (
            <button
              key={key}
              disabled={!hasTrades && !inMonth}
              onClick={() => hasTrades && setSelectedDay(key)}
              className={`relative flex aspect-square flex-col justify-between rounded-xl border p-1.5 text-left transition active:scale-95 disabled:opacity-30 ${tone} ${
                inMonth ? "" : "opacity-40"
              } ${isToday ? "ring-1 ring-primary" : ""}`}
            >
              <span
                className={`text-[11px] font-semibold tabular-nums ${
                  isToday ? "text-primary" : "text-foreground"
                }`}
              >
                {day.getDate()}
              </span>
              {hasTrades && (
                <div className="flex flex-col gap-0.5">
                  <span
                    className={`truncate text-[9px] font-bold tabular-nums leading-none ${
                      pnl > 0 ? "text-success" : pnl < 0 ? "text-destructive" : "text-muted-foreground"
                    }`}
                  >
                    {pnl >= 0 ? "+" : "−"}
                    {currencySymbol}
                    {Math.abs(pnl) >= 1000
                      ? `${(Math.abs(pnl) / 1000).toFixed(1)}k`
                      : Math.abs(pnl).toFixed(0)}
                  </span>
                  <span className="text-[8px] font-medium leading-none text-muted-foreground">
                    {dayTrades.length}T
                  </span>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="mt-5 flex items-center justify-center gap-4 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-success/60" />
          Gewinn
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-destructive/60" />
          Verlust
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm border border-white/20 bg-card/60" />
          Kein Trade
        </span>
      </div>

      {/* Day detail sheet */}
      <Sheet open={!!selectedDay} onOpenChange={(o) => !o && setSelectedDay(null)}>
        <SheetContent side="bottom" className="rounded-t-3xl border-white/10 bg-card/95 px-5 pb-8 pt-5 backdrop-blur-xl">
          <SheetHeader className="text-left">
            <SheetTitle className="text-lg font-bold capitalize">{selectedLabel}</SheetTitle>
          </SheetHeader>
          <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
            <span>{selectedTrades.length} Trades</span>
            <span
              className={`font-semibold tabular-nums ${
                selectedPnl > 0 ? "text-success" : selectedPnl < 0 ? "text-destructive" : ""
              }`}
            >
              {fmt(selectedPnl)}
            </span>
          </div>
          <div className="mt-4 max-h-[55vh] space-y-2 overflow-y-auto pr-1">
            {selectedTrades.map((t) => {
              const isWin = (Number(t.pnl) || 0) > 0;
              const isLoss = (Number(t.pnl) || 0) < 0;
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
                          : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    {isWin ? (
                      <TrendingUp className="h-4 w-4" />
                    ) : (
                      <TrendingDown className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{t.title}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {[t.asset, t.direction].filter(Boolean).join(" · ") || "—"}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-sm font-bold tabular-nums ${
                      isWin ? "text-success" : isLoss ? "text-destructive" : "text-muted-foreground"
                    }`}
                  >
                    {fmt(Number(t.pnl) || 0)}
                  </span>
                </Link>
              );
            })}
            {selectedTrades.length === 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">Keine Trades</p>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
