import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";


import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Settings2, Youtube, ExternalLink, Loader2, PartyPopper, CalendarDays, X, Plus, ChevronLeft, ChevronRight } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import type { CalendarEvent } from "@/lib/calendar.functions";
import type { NewsTweet } from "@/lib/news-feed.functions";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { BottomNav } from "@/components/BottomNav";
import { ProfileButton } from "@/components/ProfileButton";
import { updatePushPrefs } from "@/lib/push";


// Zentraler Cache: alle Nutzer lesen dieselben Daten direkt aus der DB.
// Der Server lädt sie per Cronjob alle paar Minuten und Realtime pusht
// Updates sofort an alle offenen Browser.
async function fetchCalendarFromCache(): Promise<{ events: CalendarEvent[]; error: string | null; fetchedAt: string }> {
  const { data, error } = await supabase
    .from("news_cache")
    .select("data, updated_at")
    .eq("key", "calendar")
    .maybeSingle();
  if (error) throw error;
  const payload = (data?.data as { events?: CalendarEvent[]; error?: string | null } | null) ?? null;
  return {
    events: payload?.events ?? [],
    error: payload?.error ?? null,
    fetchedAt: data?.updated_at ?? new Date().toISOString(),
  };
}

async function fetchFeedFromCache(): Promise<{ items: NewsTweet[] }> {
  const { data, error } = await supabase
    .from("news_cache")
    .select("data")
    .eq("key", "feed")
    .maybeSingle();
  if (error) throw error;
  const payload = (data?.data as { items?: NewsTweet[] } | null) ?? null;
  return { items: payload?.items ?? [] };
}

function readStoredFeed(): { items: NewsTweet[] } | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = localStorage.getItem("newsFeedCache");
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { items?: NewsTweet[] };
    return Array.isArray(parsed.items) && parsed.items.length > 0 ? { items: parsed.items } : undefined;
  } catch {
    return undefined;
  }
}

function readStoredCalendar(): { events: CalendarEvent[]; error: string | null; fetchedAt: string } | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = localStorage.getItem("economicCalendarCache");
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { events?: CalendarEvent[]; error?: string | null; fetchedAt?: string };
    const fetchedAtMs = parsed.fetchedAt ? new Date(parsed.fetchedAt).getTime() : 0;
    if (!Number.isFinite(fetchedAtMs) || Date.now() - fetchedAtMs > 30 * 60 * 1000) return undefined;
    return Array.isArray(parsed.events) && parsed.events.length > 0
      ? { events: parsed.events, error: parsed.error ?? null, fetchedAt: parsed.fetchedAt ?? new Date().toISOString() }
      : undefined;
  } catch {
    return undefined;
  }
}

const feedQueryOptions = {
  queryKey: ["news-feed-cache"] as const,
  queryFn: fetchFeedFromCache,
  staleTime: 60 * 1000,
  gcTime: 10 * 60 * 1000,
  refetchOnWindowFocus: true,
};

const calendarQueryOptions = {
  queryKey: ["economic-calendar-cache"] as const,
  queryFn: fetchCalendarFromCache,
  staleTime: 60 * 1000,
  gcTime: 60 * 60 * 1000,
  refetchOnWindowFocus: true,
  refetchOnReconnect: true,
};


export const Route = createFileRoute("/news")({
  ssr: false,
  component: NewsPage,
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(calendarQueryOptions);
    void context.queryClient.prefetchQuery(feedQueryOptions);
  },
});


const IMPACT_FILTERS: { key: "High" | "Medium" | "Low"; label: string }[] = [
  { key: "High", label: "High" },
  { key: "Medium", label: "Medium" },
  { key: "Low", label: "Low" },
];

const MARKET_CURRENCY_MAP: Record<string, string[]> = {
  Forex: ["USD", "EUR", "GBP", "JPY", "AUD", "NZD", "CAD", "CHF"],
  Indizes: ["USD", "EUR", "GBP", "JPY"],
  Indices: ["USD", "EUR", "GBP", "JPY"],
  Aktien: ["USD"],
  Stocks: ["USD"],
  Futures: ["USD"],
  Crypto: ["USD"],
  Optionen: ["USD"],
  Options: ["USD"],
  Rohstoffe: ["USD"],
  Commodities: ["USD"],
};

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

function padDatePart(value: number): string {
  return String(value).padStart(2, "0");
}

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAY_SHORT_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAY_LONG_LABELS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function dateKeyFromParts(year: number, month: number, day: number): string {
  return `${year}-${padDatePart(month)}-${padDatePart(day)}`;
}

function dateKeyFromLocalDate(date: Date): string {
  return dateKeyFromParts(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

function todayDateKey(): string {
  const now = new Date();
  return dateKeyFromParts(now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate());
}

function parseDateKey(key: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return { year: 1970, month: 1, day: 1 };
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

function normalizeDateKey(key: string): string {
  const { year, month, day } = parseDateKey(key);
  return dateKeyFromParts(year, month, day);
}

function dateKeyToCalendarDate(key: string): Date {
  const { year, month, day } = parseDateKey(key);
  return new Date(year, month - 1, day, 12);
}

function addDaysToDateKey(key: string, delta: number): string {
  const { year, month, day } = parseDateKey(key);
  const monthLengths = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let nextYear = year;
  let nextMonth = month;
  let nextDay = day + delta;

  while (nextDay > monthLengths[nextMonth - 1]) {
    nextDay -= monthLengths[nextMonth - 1];
    nextMonth += 1;
    if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
  }

  while (nextDay < 1) {
    nextMonth -= 1;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    }
    nextDay += monthLengths[nextMonth - 1];
  }

  return dateKeyFromParts(nextYear, nextMonth, nextDay);
}

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function eventDateKey(event: CalendarEvent): string | null {
  // Bucket by the user's LOCAL calendar day, not UTC. Forex Factory publishes
  // event timestamps in US Eastern time; converting to UTC and slicing the
  // date can drop holidays onto the wrong weekday for users in other zones.
  const t = new Date(event.date).getTime();
  if (!Number.isFinite(t)) return null;
  // "en-CA" formats as YYYY-MM-DD which matches our dateKey shape.
  try {
    return new Date(t).toLocaleDateString("en-CA");
  } catch {
    const match = /^(\d{4})-(\d{2})-(\d{2})T/.exec(event.date);
    return match ? dateKeyFromParts(+match[1], +match[2], +match[3]) : null;
  }
}

function weekdayIndexFromDateKey(key: string): number {
  const { year, month, day } = parseDateKey(key);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function formatDateKeyShort(key: string): string {
  const { year, month, day } = parseDateKey(key);
  return `${WEEKDAY_SHORT_LABELS[weekdayIndexFromDateKey(key)]}, ${MONTH_LABELS[month - 1]} ${day}, ${year}`;
}

function formatDateKeyLongWeekday(key: string): string {
  return WEEKDAY_LONG_LABELS[weekdayIndexFromDateKey(key)];
}

function NewsPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({ ...calendarQueryOptions, initialData: readStoredCalendar });

  // Realtime: sobald der Server-Cron neue Daten in news_cache schreibt,
  // bekommen alle Browser sofort den frischen Stand — kein User-Refresh nötig.
  useEffect(() => {
    const ch = supabase
      .channel("news_cache_changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "news_cache" },
        (payload) => {
          const key = (payload.new as { key?: string } | null)?.key;
          if (key === "calendar") queryClient.invalidateQueries({ queryKey: ["economic-calendar-cache"] });
          if (key === "feed") queryClient.invalidateQueries({ queryKey: ["news-feed-cache"] });
        },
      )
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [queryClient]);


  const [userMarkets, setUserMarkets] = useState<string[]>([]);
  const [impactFilter, setImpactFilter] = useState<Set<string>>(new Set());
  const [selectedCurrencies, setSelectedCurrencies] = useState<Set<string>>(new Set());
  const [customCurrencies, setCustomCurrencies] = useState<Set<string>>(new Set());
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [currencyInput, setCurrencyInput] = useState("");
  const [autoApplied, setAutoApplied] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [feedSettingsOpen, setFeedSettingsOpen] = useState(false);
  const [pushCalendarEnabled, setPushCalendarEnabled] = useState(true);
  const [pushFeedEnabled, setPushFeedEnabled] = useState(true);

  const FEED_SOURCES = ["ForexLive", "ForexLive · CB", "ForexLive · Crypto"] as const;
  const [feedSources, setFeedSources] = useState<Set<string>>(() => {
    if (typeof window === "undefined") return new Set(FEED_SOURCES);
    try {
      const raw = localStorage.getItem("feedSources");
      if (raw) return new Set(JSON.parse(raw));
    } catch {}
    return new Set(FEED_SOURCES);
  });
  const [feedKeyword, setFeedKeyword] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    return localStorage.getItem("feedKeyword") ?? "";
  });
  useEffect(() => {
    try { localStorage.setItem("feedSources", JSON.stringify(Array.from(feedSources))); } catch {}
  }, [feedSources]);
  useEffect(() => {
    try { localStorage.setItem("feedKeyword", feedKeyword); } catch {}
  }, [feedKeyword]);
  function toggleFeedSource(s: string) {
    setFeedSources((prev) => {
      const n = new Set(prev);
      if (n.has(s)) n.delete(s); else n.add(s);
      return n;
    });
  }

  const [selectedDay, setSelectedDay] = useState<string>(todayDateKey);
  const selectedDate = useMemo(() => {
    return dateKeyToCalendarDate(selectedDay);
  }, [selectedDay]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerMonth, setPickerMonth] = useState<Date>(selectedDate);
  const [activeTab, setActiveTab] = useState<"calendar" | "feed">("calendar");

  useEffect(() => {
    if (pickerOpen) setPickerMonth(selectedDate);
  }, [pickerOpen, selectedDate]);

  const feedQ = useQuery({ ...feedQueryOptions, initialData: readStoredFeed });

  useEffect(() => {
    if (data?.events?.length) {
      try { localStorage.setItem("economicCalendarCache", JSON.stringify(data)); } catch {}
    }
  }, [data]);

  useEffect(() => {
    if (feedQ.data?.items?.length) {
      try { localStorage.setItem("newsFeedCache", JSON.stringify(feedQ.data)); } catch {}
    }
  }, [feedQ.data]);

  // Load per-user prefs + markets from Supabase
  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) { setPrefsLoaded(true); return; }
      const { data: prof } = await supabase
        .from("profiles")
        .select("onboarding_data, news_prefs")
        .eq("id", u.user.id)
        .maybeSingle();
      const markets = (prof?.onboarding_data as { markets?: string[] } | null)?.markets ?? [];
      setUserMarkets(markets);

      const prefs = (prof?.news_prefs as {
        impactFilter?: string[];
        selectedCurrencies?: string[];
        customCurrencies?: string[];
        feedSources?: string[];
      } | null) ?? {};
      const saved = !!(prefs.impactFilter?.length || prefs.selectedCurrencies?.length || prefs.customCurrencies?.length);
      if (saved) {
        setImpactFilter(new Set(prefs.impactFilter ?? []));
        setSelectedCurrencies(new Set(prefs.selectedCurrencies ?? []));
        setCustomCurrencies(new Set(prefs.customCurrencies ?? []));
      } else {
        const autoCcy = currenciesFromMarkets(markets);
        if (autoCcy.length > 0) {
          setSelectedCurrencies(new Set(autoCcy));
          setAutoApplied(true);
        }
      }
      if (prefs.feedSources && prefs.feedSources.length > 0) {
        setFeedSources(new Set(prefs.feedSources));
      }

      // Load push toggle state (per-device subscription)
      try {
        const reg = await navigator.serviceWorker?.getRegistration?.("/");
        const sub = await reg?.pushManager.getSubscription();
        if (sub) {
          const { data: ps } = await supabase
            .from("push_subscriptions")
            .select("news_calendar_enabled, news_feed_enabled")
            .eq("endpoint", sub.endpoint)
            .maybeSingle();
          if (ps) {
            setPushCalendarEnabled(ps.news_calendar_enabled !== false);
            setPushFeedEnabled(ps.news_feed_enabled !== false);
          }
        }
      } catch {}

      setPrefsLoaded(true);
    })();
  }, []);

  // Persist filter prefs to Supabase per user
  useEffect(() => {
    if (!prefsLoaded) return;
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return;
      await supabase
        .from("profiles")
        .update({
          news_prefs: {
            impactFilter: Array.from(impactFilter),
            selectedCurrencies: Array.from(selectedCurrencies),
            customCurrencies: Array.from(customCurrencies),
            feedSources: Array.from(feedSources),
          },
        })
        .eq("id", u.user.id);
    })();
  }, [prefsLoaded, impactFilter, selectedCurrencies, customCurrencies, feedSources]);


  const events: CalendarEvent[] = data?.events ?? [];

  const allCurrencies = useMemo(() => {
    const set = new Set<string>();
    events.forEach((e) => e.country && set.add(e.country));
    customCurrencies.forEach((c) => set.add(c));
    return Array.from(set).sort();
  }, [events, customCurrencies]);

  function addCustomCurrency() {
    const c = currencyInput.trim().toUpperCase();
    if (!c) return;
    setCustomCurrencies((prev) => new Set(prev).add(c));
    setSelectedCurrencies((prev) => new Set(prev).add(c));
    setCurrencyInput("");
  }

  function removeCurrency(c: string) {
    setCustomCurrencies((prev) => {
      const next = new Set(prev);
      next.delete(c);
      return next;
    });
    setSelectedCurrencies((prev) => {
      const next = new Set(prev);
      next.delete(c);
      return next;
    });
  }

  const filtered = useMemo(() => {
    return events.filter((e) => {
      if (e.impact === "Holiday") return true;
      if (impactFilter.size > 0 && !impactFilter.has(e.impact)) return false;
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

  function toggleImpact(impact: string) {
    setImpactFilter((prev) => {
      const next = new Set(prev);
      if (next.has(impact)) next.delete(impact);
      else next.add(impact);
      return next;
    });
  }

  type DayBucket = { key: string; holidays: CalendarEvent[]; items: CalendarEvent[] };

  const dayBucket: DayBucket = useMemo(() => {
    const bucket: DayBucket = { key: selectedDay, holidays: [], items: [] };
    filtered.forEach((e) => {
      const key = eventDateKey(e);
      if (key !== selectedDay) return;
      if (e.impact === "Holiday") bucket.holidays.push(e);
      else bucket.items.push(e);
    });
    return bucket;
  }, [filtered, selectedDay]);

  const todayKey = todayDateKey();

  function selectDayKey(key: string) {
    const nextKey = normalizeDateKey(key);
    setSelectedDay(nextKey);
    setPickerMonth(dateKeyToCalendarDate(nextKey));
  }

  function shiftDay(delta: number) {
    setSelectedDay((current) => {
      const nextKey = addDaysToDateKey(current, delta);
      setPickerMonth(dateKeyToCalendarDate(nextKey));
      return nextKey;
    });
  }


  return (
    <div className="min-h-screen-safe pb-28 md:pb-8 md:pl-64">
    <div className="px-5 pt-14 pb-32">

      {/* Header */}
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Market</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">{t("news.title")}</h1>
          <p className="mt-2 text-xs text-muted-foreground">Stay ahead of the market</p>
        </div>
        {activeTab === "calendar" && (
        <Sheet open={settingsOpen} onOpenChange={setSettingsOpen}>
          <SheetTrigger asChild>
            <button
              className="glass mr-12 mt-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full md:mr-0"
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
                      onClick={() => toggleImpact(f.key)}
                      className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                        impactFilter.has(f.key) ? "bg-primary text-primary-foreground" : "glass text-muted-foreground"
                      }`}
                    >
                      <ImpactDot impact={f.key} />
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
                    const isCustom = customCurrencies.has(c);
                    return (
                      <span
                        key={c}
                        className={`group flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold tracking-wide transition-all ${
                          active ? "bg-primary text-primary-foreground" : "glass text-muted-foreground"
                        }`}
                      >
                        <button onClick={() => toggleCurrency(c)}>{c}</button>
                        {isCustom && (
                          <button

                            onClick={() => removeCurrency(c)}
                            aria-label={`Remove ${c}`}
                            className="opacity-70 hover:opacity-100"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </span>
                    );
                  })}
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    value={currencyInput}
                    onChange={(e) => setCurrencyInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCustomCurrency();
                      }
                    }}
                    placeholder="Add currency (e.g. SEK)"
                    maxLength={6}
                    className="glass flex-1 rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-wider text-foreground outline-none placeholder:text-muted-foreground/60"
                  />
                  <button
                    onClick={addCustomCurrency}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground"
                    aria-label="Add currency"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

              </div>
              <label className="glass flex cursor-pointer items-center justify-between rounded-2xl px-4 py-3">
                <span className="text-sm font-semibold">Push: Calendar alerts</span>
                <input
                  type="checkbox"
                  checked={pushCalendarEnabled}
                  onChange={(e) => {
                    setPushCalendarEnabled(e.target.checked);
                    void updatePushPrefs({ newsCalendar: e.target.checked });
                  }}
                  className="h-5 w-5 accent-primary"
                />
              </label>
              <p className="-mt-3 px-1 text-[10px] text-muted-foreground">
                Get a heads-up 5 min before, and again right when news is released.
              </p>
              <button

                onClick={() => setSettingsOpen(false)}
                className="w-full rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground"
              >
                Apply
              </button>
            </div>
          </SheetContent>
        </Sheet>
        )}
        {activeTab === "feed" && (
        <Sheet open={feedSettingsOpen} onOpenChange={setFeedSettingsOpen}>
          <SheetTrigger asChild>
            <button
              className="glass mr-12 mt-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full md:mr-0"
              aria-label="Feed settings"
            >
              <Settings2 className="h-4 w-4" />
            </button>
          </SheetTrigger>
          <SheetContent side="bottom" className="rounded-t-3xl border-t bg-background">
            <SheetHeader>
              <SheetTitle>Feed settings</SheetTitle>
            </SheetHeader>
            <div className="mt-5 space-y-5">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Sources</p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setFeedSources(new Set(FEED_SOURCES))}
                      className="text-[10px] font-semibold uppercase tracking-wider text-primary"
                    >
                      All
                    </button>
                    <button
                      onClick={() => setFeedSources(new Set())}
                      className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
                    >
                      None
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {FEED_SOURCES.map((s) => {
                    const active = feedSources.has(s);
                    return (
                      <button
                        key={s}
                        onClick={() => toggleFeedSource(s)}
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                          active ? "bg-primary text-primary-foreground" : "glass text-muted-foreground"
                        }`}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Keyword</p>
                <input
                  value={feedKeyword}
                  onChange={(e) => setFeedKeyword(e.target.value)}
                  placeholder="Filter by keyword (e.g. Fed, BTC)"
                  className="glass w-full rounded-full px-4 py-2 text-xs font-semibold text-foreground outline-none placeholder:text-muted-foreground/60"
                />
                {feedKeyword && (
                  <button
                    onClick={() => setFeedKeyword("")}
                    className="mt-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
                  >
                    Clear keyword
                  </button>
                )}
              </div>
              <label className="glass flex cursor-pointer items-center justify-between rounded-2xl px-4 py-3">
                <span className="text-sm font-semibold">Push: Feed updates</span>
                <input
                  type="checkbox"
                  checked={pushFeedEnabled}
                  onChange={(e) => {
                    setPushFeedEnabled(e.target.checked);
                    void updatePushPrefs({ newsFeed: e.target.checked });
                  }}
                  className="h-5 w-5 accent-primary"
                />
              </label>
              <p className="-mt-3 px-1 text-[10px] text-muted-foreground">
                Notifications only from your selected sources above.
              </p>
              <button

                onClick={() => setFeedSettingsOpen(false)}
                className="w-full rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground"
              >
                Apply
              </button>
            </div>
          </SheetContent>
        </Sheet>
        )}
      </div>


      {/* Tabs */}
      <div className="mb-5 glass flex rounded-full p-1">
        <button
          onClick={() => setActiveTab("calendar")}
          className={`flex-1 rounded-full px-4 py-2 text-xs font-semibold transition-all ${activeTab === "calendar" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
        >
          Calendar
        </button>
        <button
          onClick={() => setActiveTab("feed")}
          className={`flex-1 rounded-full px-4 py-2 text-xs font-semibold transition-all ${activeTab === "feed" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
        >
          Feed
        </button>
      </div>

      {activeTab === "calendar" && (<>
      {/* Day navigator */}
      <div className="mb-5">
        {selectedDay === todayKey && (
          <p className="mb-1.5 text-center text-[11px] font-bold uppercase tracking-[0.18em] text-success">
            Today
          </p>
        )}
        <div className="glass flex items-center justify-between rounded-full p-1.5">
          <button
            type="button"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              shiftDay(-1);
            }}
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:text-foreground active:scale-95 transition"
            aria-label="Previous day"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
            <PopoverTrigger asChild>
              <button type="button" className="flex items-center gap-2 px-3 py-1 text-sm font-bold tracking-tight">
                <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
                {formatDateKeyShort(selectedDay)}
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="center">
              <Calendar
                mode="single"
                selected={selectedDate}
                month={pickerMonth}
                defaultMonth={selectedDate}
                onMonthChange={setPickerMonth}
                onSelect={(date) => {
                  if (!date) return;
                  const key = normalizeDateKey(dateKeyFromLocalDate(date));
                  selectDayKey(key);
                  setPickerOpen(false);
                }}
                onDayClick={(day) => {
                  if (!day) return;
                  const key = normalizeDateKey(dateKeyFromLocalDate(day));
                  selectDayKey(key);
                  setPickerOpen(false);
                }}
                initialFocus
                className={cn("p-3 pointer-events-auto")}
              />
            </PopoverContent>
          </Popover>

          <button
            type="button"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              shiftDay(1);
            }}
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:text-foreground active:scale-95 transition"
            aria-label="Next day"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        {selectedDay !== todayKey && (
          <button
            onClick={() => {
              selectDayKey(todayDateKey());
              void Promise.all([
                queryClient.invalidateQueries({ queryKey: ["economic-calendar-cache"] }),
                queryClient.invalidateQueries({ queryKey: ["news-feed-cache"] }),
              ]);
            }}

            className="mx-auto mt-2 block text-[11px] font-semibold uppercase tracking-wider text-primary"
          >
            Back to today
          </button>
        )}
      </div>

      {/* Active filter chips */}
      {(impactFilter.size > 0 || selectedCurrencies.size > 0) && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {autoApplied && selectedCurrencies.size > 0 && (
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Auto:</span>
          )}
          {Array.from(impactFilter).map((imp) => (
            <span key={imp} className="glass flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold">
              <ImpactDot impact={imp} /> {imp}
              <button onClick={() => toggleImpact(imp)} className="text-muted-foreground">×</button>
            </span>
          ))}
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

      {!isLoading && !error && (() => {
        const day = dayBucket;
        const weekday = formatDateKeyLongWeekday(selectedDay);
        const empty = day.items.length === 0 && day.holidays.length === 0;
        return (
          <section>
            {day.holidays.length > 0 && (
              <HolidayBanner weekday={weekday} holidays={day.holidays} />
            )}

            {day.items.length > 0 && (
              <div className="space-y-2">
                {day.items.map((e) => (
                  <EventItem key={e.id} e={e} />
                ))}
              </div>
            )}


            {empty && (
              <div className="rounded-3xl border border-dashed border-white/5 bg-muted/10 px-4 py-8 text-center text-[12px] text-muted-foreground">
                {selectedDay === todayKey ? "No news today." : "No scheduled events."}
              </div>
            )}
          </section>
        );
      })()}
      </>)}

      {activeTab === "feed" && <FeedView q={feedQ} sources={feedSources} keyword={feedKeyword} />}

      <p className="mt-8 text-center text-[10px] text-muted-foreground">
        {activeTab === "calendar"
          ? "Calendar data via faireconomy.media · Quotes via Yahoo Finance · Informational use only"
          : "Feed via ForexLive · Informational use only"}
      </p>
    </div>
      <BottomNav />
      <ProfileButton />
    </div>
  );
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

function impactBorderClass(impact: string): string {
  if (impact === "High") return "border-destructive/40";
  if (impact === "Medium") return "border-[oklch(0.78_0.15_70)]/40";
  if (impact === "Low") return "border-success/40";
  return "border-border/40";
}

function formatEventTime(event: CalendarEvent): string {
  const sourceTime = /^\d{4}-\d{2}-\d{2}T(\d{2}):(\d{2})/.exec(event.id);
  if (sourceTime) return `${sourceTime[1]}:${sourceTime[2]}`;

  return new Date(event.date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
}

function EventItem({ e }: { e: CalendarEvent }) {
  const [open, setOpen] = useState(false);
  const live = liveUrlFor(e.title);
  const time = formatEventTime(e);
  const dateLong = (() => {
    const k = eventDateKey(e);
    return k ? formatDateKeyShort(k) : "";
  })();
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`w-full text-left rounded-2xl border ${impactBorderClass(e.impact)} bg-card/40 backdrop-blur-xl px-4 py-3 transition-colors hover:bg-card/60`}
      >
        <div className="flex items-start gap-3">
          <div className="w-14 shrink-0">
            <p className="text-[11px] font-semibold tabular-nums text-foreground">{time}</p>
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
              <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-destructive/15 px-2 py-0.5 text-[10px] font-semibold text-destructive">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-destructive opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-destructive" />
                </span>
                LIVE
                <Youtube className="h-2.5 w-2.5" />
              </span>
            )}
            {(e.actual || e.forecast || e.previous) && (
              <div className="mt-1.5 flex flex-wrap gap-3 text-[10px] tabular-nums">
                {e.actual && (
                  <span>
                    <span className="text-muted-foreground">Actual </span>
                    <span className="font-semibold text-success">{e.actual}</span>
                  </span>
                )}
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
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-3xl">
          <SheetHeader>
            <SheetTitle className="text-left text-base leading-snug">{e.title}</SheetTitle>
          </SheetHeader>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="font-semibold text-foreground">{e.country}</span>
            <span>· {dateLong}</span>
            <span>· {time}</span>
            <span className="ml-1 inline-flex items-center gap-1">
              <ImpactDot impact={e.impact} />
              <span>{e.impact}</span>
            </span>
            {live && (
              <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-destructive/15 px-2 py-0.5 text-[10px] font-semibold text-destructive">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" />
                LIVE
              </span>
            )}
          </div>

          {(e.actual || e.forecast || e.previous) && (
            <div className="mt-4 grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-muted/30 px-3 py-2">
                <p className="text-[10px] text-muted-foreground">Actual</p>
                <p className="text-sm font-semibold text-success">{e.actual || "—"}</p>
              </div>
              <div className="rounded-xl bg-muted/30 px-3 py-2">
                <p className="text-[10px] text-muted-foreground">Forecast</p>
                <p className="text-sm font-semibold text-foreground">{e.forecast || "—"}</p>
              </div>
              <div className="rounded-xl bg-muted/30 px-3 py-2">
                <p className="text-[10px] text-muted-foreground">Previous</p>
                <p className="text-sm font-semibold text-muted-foreground">{e.previous || "—"}</p>
              </div>
            </div>
          )}

          <p className="mt-4 text-[12px] leading-relaxed text-muted-foreground">
            {eventDescription(e)}
          </p>

          <div className="mt-4 flex flex-col gap-2">
            {live && (
              <a
                href={live}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-destructive/15 px-4 py-3 text-sm font-semibold text-destructive transition-colors hover:bg-destructive/25"
              >
                <Youtube className="h-4 w-4" />
                Watch livestream
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            <a
              href={`https://news.google.com/search?q=${encodeURIComponent(e.title + " " + (e.country || ""))}&hl=en-US`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Read latest news
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

function eventDescription(e: CalendarEvent): string {
  const parts: string[] = [];
  if (e.impact === "High") parts.push("High-impact event — expect elevated volatility around the release.");
  else if (e.impact === "Medium") parts.push("Medium-impact event — may cause short-term moves in related instruments.");
  else if (e.impact === "Low") parts.push("Low-impact event — usually limited market reaction.");
  if (/Speaks|Press Conf|Testifies|Rate Statement|Monetary Policy Statement/i.test(e.title)) {
    parts.push("Central bank speaker / statement — tap \"Watch livestream\" to follow live.");
  }
  if (e.country) parts.push(`Affects ${e.country} and related pairs.`);
  return parts.join(" ");
}


function FeedView({
  q,
  sources,
  keyword,
}: {
  q: { data?: { items: NewsTweet[] }; isLoading: boolean; error: unknown };
  sources: Set<string>;
  keyword: string;
}) {
  const [selected, setSelected] = useState<NewsTweet | null>(null);

  if (q.isLoading) {
    return (
      <div className="flex items-center justify-center py-16 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }
  if (q.error) {
    return <p className="py-10 text-center text-sm text-destructive">Could not load feed.</p>;
  }
  const all = q.data?.items ?? [];
  const kw = keyword.trim().toLowerCase();
  const items = all.filter((t) => {
    if (sources.size > 0 && !sources.has(t.source)) return false;
    if (kw) {
      const hay = `${t.title} ${t.summary ?? ""}`.toLowerCase();
      if (!hay.includes(kw)) return false;
    }
    return true;
  });
  if (items.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-white/5 bg-muted/10 px-4 py-8 text-center text-[12px] text-muted-foreground">
        No news matching your filters.
      </div>
    );
  }
  return (
    <>
      <div className="space-y-2.5">
        {items.map((t) => (
          <TweetCard key={t.id} t={t} onOpen={() => setSelected(t)} />
        ))}
      </div>
      <TweetDetailSheet item={selected} onClose={() => setSelected(null)} />
    </>
  );
}

function TweetDetailSheet({ item, onClose }: { item: NewsTweet | null; onClose: () => void }) {
  const live = item ? liveUrlFor(item.title) : null;
  const isLive = !!item && /\b(live|livestream|live stream|press conf|speaks|testifies)\b/i.test(item.title);
  return (
    <Sheet open={!!item} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-3xl">
        {item && (
          <>
            <SheetHeader>
              <SheetTitle className="text-left text-base leading-snug">{item.title}</SheetTitle>
            </SheetHeader>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
              <span className="font-semibold text-foreground">{item.author}</span>
              <span>· {item.source}</span>
              <span>· {timeAgo(item.pubDate)}</span>
              {isLive && (
                <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold text-red-500">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" />
                  LIVE
                </span>
              )}
            </div>
            {item.image && (
              <img
                src={item.image}
                alt=""
                className="mt-3 w-full rounded-xl object-cover"
                onError={(e) => { e.currentTarget.style.display = "none"; }}
              />
            )}
            {item.summary && (
              <p className="mt-3 text-[13px] leading-relaxed text-foreground/90 whitespace-pre-line">
                {item.summary}
              </p>
            )}
            <div className="mt-4 flex flex-col gap-2">
              {live && (
                <a
                  href={live}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-500/15 px-4 py-3 text-sm font-semibold text-red-500 transition-colors hover:bg-red-500/25"
                >
                  <Youtube className="h-4 w-4" />
                  Watch livestream
                </a>
              )}
              {item.link && (
                <a
                  href={item.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  Open full article
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  return `${d}d`;
}

function TweetCard({ t, onOpen }: { t: NewsTweet; onOpen: () => void }) {
  const initial = (t.author || t.source).charAt(0).toUpperCase();
  const isLive = /\b(live|livestream|live stream|press conf|speaks|testifies)\b/i.test(t.title);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="block w-full text-left overflow-hidden rounded-2xl border border-border/40 bg-card/40 backdrop-blur-xl transition-colors hover:bg-card/60"
    >
      <div className="flex items-stretch gap-3">
        {t.image ? (
          <img
            src={t.image}
            alt=""
            loading="lazy"
            className="w-24 shrink-0 self-stretch object-cover"
            onError={(e) => {
              const el = e.currentTarget;
              const fallback = document.createElement("div");
              fallback.className =
                "flex w-24 shrink-0 self-stretch items-center justify-center bg-primary/15 text-[18px] font-bold text-primary";
              fallback.textContent = initial;
              el.replaceWith(fallback);
            }}
          />
        ) : (
          <div className="flex w-24 shrink-0 self-stretch items-center justify-center bg-primary/15 text-[18px] font-bold text-primary">
            {initial}
          </div>
        )}
        <div className="min-w-0 flex-1 py-3 pr-4">
          <div className="flex items-center gap-1.5 text-[11px]">
            <span className="font-semibold text-foreground truncate">{t.author}</span>
            <span className="text-muted-foreground">· {t.source}</span>
            <span className="text-muted-foreground">· {timeAgo(t.pubDate)}</span>
            {isLive && (
              <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-red-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-red-500">
                <span className="h-1 w-1 animate-pulse rounded-full bg-red-500" />
                LIVE
              </span>
            )}
          </div>
          <p className="mt-1 text-[13px] font-medium leading-snug text-foreground">{t.title}</p>
          {t.summary && t.summary !== t.title && (
            <p className="mt-1 line-clamp-3 text-[12px] leading-snug text-muted-foreground">{t.summary}</p>
          )}
          <div className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold text-primary">
            Tap for details
          </div>
        </div>
      </div>
    </button>
  );
}


