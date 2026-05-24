import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Flame, Filter, Youtube, ExternalLink, Sparkles, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getEconomicCalendar, type CalendarEvent } from "@/lib/calendar.functions";

export const Route = createFileRoute("/_authenticated/news")({ component: NewsPage });

type ImpactKey = "all" | "High" | "Medium" | "Low" | "Holiday";

const IMPACT_FILTERS: { key: ImpactKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "High", label: "High" },
  { key: "Medium", label: "Medium" },
  { key: "Low", label: "Low" },
  { key: "Holiday", label: "Holiday" },
];

// Map central-bank speeches & rate decisions to official live streams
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
  const isSpeechOrPresser = /(Speaks|Press Conf|Rate Statement|Monetary Policy Statement|Testifies)/i.test(title);
  if (!isSpeechOrPresser) return null;
  const hit = LIVE_STREAMS.find((s) => s.match.test(title));
  return hit?.url ?? "https://www.youtube.com/results?search_query=" + encodeURIComponent(title + " live");
}

function NewsPage() {
  const fetchCal = useServerFn(getEconomicCalendar);
  const { data, isLoading, error } = useQuery({
    queryKey: ["economic-calendar"],
    queryFn: () => fetchCal(),
    staleTime: 5 * 60 * 1000,
  });

  const [userMarkets, setUserMarkets] = useState<string[]>([]);
  const [impactFilter, setImpactFilter] = useState<ImpactKey>("all");
  const [currencyFilter, setCurrencyFilter] = useState<string>("All");
  const fearGreed = 72;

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
    })();
  }, []);

  const events: CalendarEvent[] = data?.events ?? [];

  const currencies = useMemo(() => {
    const set = new Set<string>();
    events.forEach((e) => e.country && set.add(e.country));
    return ["All", ...Array.from(set)];
  }, [events]);

  const filtered = useMemo(() => {
    return events.filter((e) => {
      if (impactFilter !== "all" && e.impact !== impactFilter) return false;
      if (currencyFilter !== "All" && e.country !== currencyFilter) return false;
      return true;
    });
  }, [events, impactFilter, currencyFilter]);

  const grouped = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    filtered.forEach((e) => {
      const d = new Date(e.date);
      const key = d.toISOString().slice(0, 10);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(e);
    });
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  const todayKey = new Date().toISOString().slice(0, 10);

  return (
    <div className="px-5 pt-14 pb-32">
      <div className="mb-6">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Market</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">Economic Calendar</h1>
        {userMarkets.length > 0 && (
          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Sparkles className="h-3 w-3 text-primary" />
            Tailored to {userMarkets.join(" · ")}
          </p>
        )}
      </div>

      {/* Sentiment */}
      <div className="glass mb-5 rounded-3xl p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Fear & Greed</p>
            <p className="mt-1 text-3xl font-bold text-gradient">{fearGreed}</p>
            <p className="text-xs text-muted-foreground">Greed</p>
          </div>
          <div className="relative flex h-20 w-20 items-center justify-center">
            <svg className="absolute inset-0 -rotate-90" viewBox="0 0 36 36">
              <path d="M18 2.0845 a15.9 15.9 0 0 1 0 31.8 a15.9 15.9 0 0 1 0-31.8" fill="none" stroke="oklch(0.22 0.01 240)" strokeWidth="3" />
              <path d="M18 2.0845 a15.9 15.9 0 0 1 0 31.8 a15.9 15.9 0 0 1 0-31.8" fill="none" stroke="oklch(0.82 0.16 175)" strokeWidth="3" strokeDasharray={`${fearGreed}, 100`} strokeLinecap="round" />
            </svg>
            <Flame className="h-7 w-7 text-primary" />
          </div>
        </div>
      </div>

      {/* Impact filter */}
      <div className="mb-3 flex items-center gap-2 overflow-x-auto scrollbar-hide">
        <Filter className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        {IMPACT_FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setImpactFilter(f.key)}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-all ${
              impactFilter === f.key ? "bg-primary text-primary-foreground" : "glass text-muted-foreground"
            }`}
          >
            {f.key !== "all" && f.key !== "Holiday" && <ImpactDot impact={f.key} />}
            {f.label}
          </button>
        ))}
      </div>

      {/* Currency filter */}
      <div className="mb-4 -mx-5 flex gap-2 overflow-x-auto px-5 scrollbar-hide">
        {currencies.map((c) => (
          <button
            key={c}
            onClick={() => setCurrencyFilter(c)}
            className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold tracking-wide transition-all ${
              currencyFilter === c ? "bg-primary text-primary-foreground" : "glass text-muted-foreground"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {isLoading && (
        <div className="flex items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      )}

      {error && (
        <p className="py-10 text-center text-sm text-destructive">Could not load calendar.</p>
      )}

      {!isLoading && !error && (
        <div className="space-y-5">
          {grouped.map(([day, items]) => {
            const d = new Date(day + "T00:00:00");
            const isToday = day === todayKey;
            const label = d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
            return (
              <section key={day}>
                <div className="mb-2 flex items-baseline justify-between px-1">
                  <h2 className="text-sm font-bold tracking-tight">{isToday ? "Today" : label}</h2>
                  {isToday && <span className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</span>}
                </div>
                <div className="glass overflow-hidden rounded-3xl">
                  {items.map((e, i) => (
                    <EventItem key={i} e={e} divider={i !== 0} />
                  ))}
                </div>
              </section>
            );
          })}
          {grouped.length === 0 && (
            <p className="py-10 text-center text-sm text-muted-foreground">No events match your filters.</p>
          )}
        </div>
      )}

      <p className="mt-8 text-center text-[10px] text-muted-foreground">
        Calendar data via faireconomy.media · For informational use only
      </p>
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

function formatTime(iso: string, impact: string): string {
  if (impact === "Holiday") return "All Day";
  const d = new Date(iso);
  // Detect "all day" / tentative encodings used by the feed
  const hh = d.getUTCHours();
  // The feed uses ET (-04:00). Display in user's local time.
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
  void hh;
}

function EventItem({ e, divider }: { e: CalendarEvent; divider: boolean }) {
  const isHoliday = e.impact === "Holiday";
  const live = liveUrlFor(e.title);
  return (
    <div className={`px-4 py-3 ${divider ? "border-t border-white/5" : ""}`}>
      <div className="flex items-start gap-3">
        <div className="w-14 shrink-0">
          <p className="text-[11px] font-semibold tabular-nums text-foreground">{formatTime(e.date, e.impact)}</p>
        </div>
        <div className="w-10 shrink-0">
          <span className="text-[11px] font-bold text-muted-foreground">{e.country}</span>
        </div>
        <div className="shrink-0 pt-1">
          <ImpactDot impact={e.impact} />
        </div>
        <div className="min-w-0 flex-1">
          <p className={`text-[13px] font-medium leading-snug ${isHoliday ? "italic text-muted-foreground" : "text-foreground"}`}>
            {e.title}
          </p>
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
          {(e.forecast || e.previous) && !isHoliday && (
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
