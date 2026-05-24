import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Settings2, Youtube, ExternalLink, Loader2, PartyPopper, CalendarDays, TrendingUp, TrendingDown, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getEconomicCalendar, type CalendarEvent } from "@/lib/calendar.functions";
import { getMarketQuotes, type Quote } from "@/lib/quotes.functions";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const calendarQueryOptions = {
  queryKey: ["economic-calendar"] as const,
  queryFn: () => getEconomicCalendar(),
  staleTime: 10 * 60 * 1000, // 10 min
  gcTime: 60 * 60 * 1000, // 1 h
};

export const Route = createFileRoute("/_authenticated/news")({
  component: NewsPage,
  loader: ({ context }) => {
    // Prefetch in parallel during navigation so data is hot on render
    void context.queryClient.prefetchQuery(calendarQueryOptions);
  },
});

type ImpactKey = "all" | "High" | "Medium" | "Low";

const IMPACT_FILTERS: { key: ImpactKey; label: string }[] = [
  { key: "all", label: "All impacts" },
  { key: "High", label: "High" },
  { key: "Medium", label: "Medium" },
  { key: "Low", label: "Low" },
];

const MARKET_CURRENCY_MAP: Record<string, string[]> = {
  Forex: ["USD", "EUR", "GBP", "JPY", "AUD", "NZD", "CAD", "CHF"],
  Indizes: ["USD", "EUR", "GBP", "JPY"],
  Aktien: ["USD"],
  Futures: ["USD"],
  Crypto: ["USD"],
  Optionen: ["USD"],
  Rohstoffe: ["USD"],
};

// Map onboarding markets -> Yahoo Finance tickers
const MARKET_TICKERS: Record<string, string[]> = {
  Indizes: ["^NDX", "^GSPC", "^GDAXI"],
  Aktien: ["^GSPC", "^NDX"],
  Futures: ["NQ=F", "ES=F"],
  Forex: ["EURUSD=X", "GBPUSD=X", "USDJPY=X"],
  Crypto: ["BTC-USD", "ETH-USD", "SOL-USD"],
  Rohstoffe: ["GC=F", "CL=F", "SI=F"],
  Optionen: ["^GSPC", "^NDX"],
};

function tickersFromMarkets(markets: string[]): string[] {
  const set = new Set<string>();
  markets.forEach((m) => (MARKET_TICKERS[m] ?? []).forEach((t) => set.add(t)));
  if (set.size === 0) ["^GSPC", "^NDX", "BTC-USD"].forEach((t) => set.add(t));
  return Array.from(set);
}

function currenciesFromMarkets(markets: string[]): string[] {
  const set = new Set<string>();
  markets.forEach((m) => (MARKET_CURRENCY_MAP[m] ?? []).forEach((c) => set.add(c)));
  return Array.from(set);
}

const LIVE_STREAMS: { match: RegExp; url: string }[] = [
  { match: /\b(FOMC|Fed Chair|Powell|Fed Member|Fed Gov)\b/i, url: "https://www.youtube.com/@federalreserve/live" },
  { match: /\b(BOE|MPC|Bailey|BoE Gov)\b/i, url: "https://www.youtube.com/@bankofengland/live" },
  { match: /\b(ECB|Lagarde|ECB Pres)\b/i, url: "https://www.youtube.com/@ecbeuro/live" },
  { match: /\b(BOC|BoC Gov|Macklem)\b/i, url: "https://www.youtube.com/@bankofcanada/live" },
  { match: /\b(BOJ|Ueda)\b/i, url: "https://www.youtube.com/@BankofJapan/live" },
  { match: /\b(RBA|Bullock)\b/i, url: "https://www.youtube.com/@ReserveBankofAustralia/live" },
  { match: /\b(RBNZ|Orr)\b/i, url: "https://www.youtube.com/@ReserveBankofNewZealand/live" },
  { match: /\b(SNB|Jordan|Schlegel)\b/i, url: "https://www.youtube.com/@SwissNationalBank/live" },
];

function liveUrlFor(title: string): string | null {
  if (!/(Speaks|Press Conf|Rate Statement|Monetary Policy Statement|Testifies)/i.test(title)) return null;
  const hit = LIVE_STREAMS.find((s) => s.match.test(title));
  return hit?.url ?? "https://www.youtube.com/results?search_query=" + encodeURIComponent(title + " live");
}

function NewsPage() {
  const fetchCal = useServerFn(getEconomicCalendar);
  const fetchQuotes = useServerFn(getMarketQuotes);
  const { data, isLoading, error } = useQuery({
    queryKey: ["economic-calendar"],
    queryFn: () => fetchCal(),
    staleTime: 5 * 60 * 1000,
  });

  const [userMarkets, setUserMarkets] = useState<string[]>([]);
  const [impactFilter, setImpactFilter] = useState<ImpactKey>("all");
  const [selectedCurrencies, setSelectedCurrencies] = useState<Set<string>>(new Set());
  const [autoApplied, setAutoApplied] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dateFilter, setDateFilter] = useState<string>(""); // YYYY-MM-DD

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return;
      const { data: prof } = await supabase
        .from("profiles")
        .select("onboarding_data")
        .eq("id", u.user.id)
        .maybeSingle();
      const raw = (prof?.onboarding_data as { markets?: string[] } | null)?.markets ?? [];
      setUserMarkets(raw);
      const autoCcy = currenciesFromMarkets(raw);
      if (autoCcy.length > 0) {
        setSelectedCurrencies(new Set(autoCcy));
        setAutoApplied(true);
      }
    })();
  }, []);

  const tickers = useMemo(() => tickersFromMarkets(userMarkets), [userMarkets]);
  const { data: quotesData } = useQuery({
    queryKey: ["market-quotes", tickers.join(",")],
    queryFn: () => fetchQuotes({ data: { symbols: tickers } }),
    enabled: tickers.length > 0,
    staleTime: 60_000,
    refetchInterval: 60_000,
  });

  const events: CalendarEvent[] = data?.events ?? [];

  const allCurrencies = useMemo(() => {
    const set = new Set<string>();
    events.forEach((e) => e.country && set.add(e.country));
    return Array.from(set).sort();
  }, [events]);

  const filtered = useMemo(() => {
    return events.filter((e) => {
      if (e.impact === "Holiday") return true;
      if (impactFilter !== "all" && e.impact !== impactFilter) return false;
      if (selectedCurrencies.size > 0 && !selectedCurrencies.has(e.country)) return false;
      return true;
    });
  }, [events, impactFilter, selectedCurrencies]);

  function toggleCurrency(c: string) {
    setSelectedCurrencies((prev) => {
      const next = new Set(prev);
      if (next.has(c)) next.delete(c);
      else next.add(c);
      return next;
    });
  }

  type DayBucket = { key: string; holidays: CalendarEvent[]; items: CalendarEvent[] };

  // Build buckets for the whole week (all 7 days even when empty),
  // or just the picked date when dateFilter is set.
  const grouped: DayBucket[] = useMemo(() => {
    const map = new Map<string, DayBucket>();
    filtered.forEach((e) => {
      const key = new Date(e.date).toISOString().slice(0, 10);
      if (!map.has(key)) map.set(key, { key, holidays: [], items: [] });
      const b = map.get(key)!;
      if (e.impact === "Holiday") b.holidays.push(e);
      else b.items.push(e);
    });

    let keys: string[];
    if (dateFilter) {
      keys = [dateFilter];
    } else {
      // Span from today through end of upcoming Sunday (or any keys present, whichever is wider)
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const span: string[] = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(today);
        d.setDate(today.getDate() + i);
        span.push(d.toISOString().slice(0, 10));
      }
      const all = new Set<string>([...span, ...map.keys()]);
      keys = Array.from(all).sort();
    }

    return keys.map((k) => map.get(k) ?? { key: k, holidays: [], items: [] });
  }, [filtered, dateFilter]);

  const todayKey = new Date().toISOString().slice(0, 10);

  return (
    <div className="px-5 pt-14 pb-32">
      {/* Header */}
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Market</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Economic Calendar</h1>
          {userMarkets.length > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">Tailored to {userMarkets.join(" · ")}</p>
          )}
        </div>
        <Sheet open={settingsOpen} onOpenChange={setSettingsOpen}>
          <SheetTrigger asChild>
            <button
              className="glass mt-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
              aria-label="Filters"
            >
              <Settings2 className="h-4 w-4" />
            </button>
          </SheetTrigger>
          <SheetContent side="bottom" className="rounded-t-3xl border-t bg-background">
            <SheetHeader>
              <SheetTitle>Filters</SheetTitle>
            </SheetHeader>
            <div className="mt-5 space-y-5">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Impact</p>
                <div className="flex flex-wrap gap-2">
                  {IMPACT_FILTERS.map((f) => (
                    <button
                      key={f.key}
                      onClick={() => setImpactFilter(f.key)}
                      className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                        impactFilter === f.key ? "bg-primary text-primary-foreground" : "glass text-muted-foreground"
                      }`}
                    >
                      {f.key !== "all" && <ImpactDot impact={f.key} />}
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Currency</p>
                  <div className="flex gap-2">
                    {userMarkets.length > 0 && (
                      <button
                        onClick={() => setSelectedCurrencies(new Set(currenciesFromMarkets(userMarkets)))}
                        className="text-[10px] font-semibold uppercase tracking-wider text-primary"
                      >
                        Auto
                      </button>
                    )}
                    <button
                      onClick={() => setSelectedCurrencies(new Set())}
                      className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {allCurrencies.map((c) => {
                    const active = selectedCurrencies.has(c);
                    return (
                      <button
                        key={c}
                        onClick={() => toggleCurrency(c)}
                        className={`rounded-full px-3 py-1.5 text-xs font-bold tracking-wide transition-all ${
                          active ? "bg-primary text-primary-foreground" : "glass text-muted-foreground"
                        }`}
                      >
                        {c}
                      </button>
                    );
                  })}
                </div>
              </div>
              <button
                onClick={() => setSettingsOpen(false)}
                className="w-full rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground"
              >
                Apply
              </button>
            </div>
          </SheetContent>
        </Sheet>
      </div>

      {/* Market pulse: live quotes tailored to user's markets */}
      <MarketPulse quotes={quotesData?.quotes ?? []} />

      {/* Date picker */}
      <div className="mb-4 flex items-center gap-2">
        <label className="glass flex flex-1 items-center gap-2 rounded-full px-4 py-2.5">
          <CalendarDays className="h-4 w-4 text-muted-foreground" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Jump to</span>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="flex-1 bg-transparent text-sm font-semibold text-foreground outline-none [color-scheme:dark]"
          />
        </label>
        {dateFilter && (
          <button
            onClick={() => setDateFilter("")}
            className="glass flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground"
            aria-label="Clear date"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Active filter chips */}
      {(impactFilter !== "all" || selectedCurrencies.size > 0) && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {autoApplied && selectedCurrencies.size > 0 && (
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Auto:</span>
          )}
          {impactFilter !== "all" && (
            <span className="glass flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold">
              <ImpactDot impact={impactFilter} /> {impactFilter}
              <button onClick={() => setImpactFilter("all")} className="text-muted-foreground">×</button>
            </span>
          )}
          {Array.from(selectedCurrencies).map((c) => (
            <span key={c} className="glass flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold">
              {c}
              <button onClick={() => toggleCurrency(c)} className="text-muted-foreground">×</button>
            </span>
          ))}
        </div>
      )}

      {isLoading && (
        <div className="flex items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      )}

      {error && <p className="py-10 text-center text-sm text-destructive">Could not load calendar.</p>}

      {!isLoading && !error && (
        <div className="space-y-5">
          {grouped.map((day) => {
            const d = new Date(day.key + "T00:00:00");
            const isToday = day.key === todayKey;
            const label = d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
            const weekday = d.toLocaleDateString("en-US", { weekday: "long" });
            const empty = day.items.length === 0 && day.holidays.length === 0;
            return (
              <section key={day.key}>
                <div className="mb-2 flex items-baseline justify-between px-1">
                  <h2 className="text-sm font-bold tracking-tight">{isToday ? "Today" : label}</h2>
                  {isToday && (
                    <span className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</span>
                  )}
                </div>

                {day.holidays.length > 0 && (
                  <HolidayBanner weekday={weekday} holidays={day.holidays} />
                )}

                {day.items.length > 0 && (
                  <div className="glass overflow-hidden rounded-3xl">
                    {day.items.map((e, i) => (
                      <EventItem key={i} e={e} divider={i !== 0} />
                    ))}
                  </div>
                )}

                {empty && (
                  <div className="rounded-3xl border border-dashed border-white/5 bg-muted/10 px-4 py-5 text-center text-[12px] text-muted-foreground">
                    {isToday ? "No news today." : "No scheduled events."}
                  </div>
                )}
              </section>
            );
          })}
          {grouped.length === 0 && (
            <p className="py-10 text-center text-sm text-muted-foreground">No events match your filters.</p>
          )}
        </div>
      )}

      <p className="mt-8 text-center text-[10px] text-muted-foreground">
        Calendar data via faireconomy.media · Quotes via Yahoo Finance · Informational use only
      </p>
    </div>
  );
}

function MarketPulse({ quotes }: { quotes: Quote[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  if (quotes.length === 0) {
    return (
      <div className="glass mb-5 rounded-3xl p-5">
        <p className="text-xs uppercase tracking-wider text-muted-foreground">Market pulse</p>
        <p className="mt-2 text-xs text-muted-foreground">Loading live quotes…</p>
      </div>
    );
  }
  return (
    <div className="glass mb-5 rounded-3xl p-4">
      <div className="mb-2 flex items-center justify-between px-1">
        <p className="text-xs uppercase tracking-wider text-muted-foreground">Market pulse</p>
        <span className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-success" />
          </span>
          Live
        </span>
      </div>
      <div ref={scrollRef} className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {quotes.map((q) => {
          const up = q.changePct >= 0;
          return (
            <div
              key={q.symbol}
              className="min-w-[140px] shrink-0 rounded-2xl border border-white/5 bg-background/40 p-3"
            >
              <p className="truncate text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {q.label}
              </p>
              <p className="mt-1 text-lg font-bold tabular-nums">
                {formatPrice(q.price)}
              </p>
              <div className={`mt-0.5 flex items-center gap-1 text-[11px] font-semibold tabular-nums ${up ? "text-success" : "text-destructive"}`}>
                {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                {up ? "+" : ""}{q.changePct.toFixed(2)}%
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function formatPrice(n: number): string {
  if (n >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (n >= 10) return n.toFixed(2);
  return n.toFixed(4);
}

function HolidayBanner({ weekday, holidays }: { weekday: string; holidays: CalendarEvent[] }) {
  const countries = Array.from(new Set(holidays.map((h) => h.country)));
  return (
    <div className="mb-3 flex items-center gap-3 rounded-3xl border border-white/5 bg-muted/30 p-4">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">
        <PartyPopper className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold">{weekday} · Bank Holiday</p>
        <p className="truncate text-[11px] text-muted-foreground">{countries.join(" · ")}</p>
      </div>
    </div>
  );
}

function ImpactDot({ impact }: { impact: string }) {
  const cls =
    impact === "High"
      ? "bg-destructive"
      : impact === "Medium"
      ? "bg-[oklch(0.78_0.15_70)]"
      : impact === "Low"
      ? "bg-success"
      : "bg-muted-foreground";
  return <span className={`inline-block h-2 w-2 rounded-full ${cls}`} />;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
}

function EventItem({ e, divider }: { e: CalendarEvent; divider: boolean }) {
  const live = liveUrlFor(e.title);
  return (
    <div className={`px-4 py-3 ${divider ? "border-t border-white/5" : ""}`}>
      <div className="flex items-start gap-3">
        <div className="w-14 shrink-0">
          <p className="text-[11px] font-semibold tabular-nums text-foreground">{formatTime(e.date)}</p>
        </div>
        <div className="w-10 shrink-0">
          <span className="text-[11px] font-bold text-muted-foreground">{e.country}</span>
        </div>
        <div className="shrink-0 pt-1">
          <ImpactDot impact={e.impact} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium leading-snug text-foreground">{e.title}</p>
          {live && (
            <a
              href={live}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-destructive/15 px-2 py-0.5 text-[10px] font-semibold text-destructive transition-colors hover:bg-destructive/25"
            >
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-destructive opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-destructive" />
              </span>
              LIVE
              <Youtube className="h-2.5 w-2.5" />
              Watch
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
          )}
          {(e.forecast || e.previous) && (
            <div className="mt-1.5 flex gap-3 text-[10px] tabular-nums">
              {e.forecast && (
                <span>
                  <span className="text-muted-foreground">Forecast </span>
                  <span className="font-semibold text-foreground">{e.forecast}</span>
                </span>
              )}
              {e.previous && (
                <span>
                  <span className="text-muted-foreground">Previous </span>
                  <span className="font-semibold text-muted-foreground">{e.previous}</span>
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
