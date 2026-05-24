import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Flame, TrendingUp, TrendingDown, Sparkles, Calendar, Filter, Youtube, Radio, ExternalLink } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/news")({ component: NewsPage });

type Impact = "high" | "medium" | "low" | "holiday";
type EventRow = {
  time: string; // "08:30" oder "All Day" oder "Tentative"
  currency: string; // USD, EUR ...
  impact: Impact;
  title: string;
  actual?: string;
  forecast?: string;
  previous?: string;
  isLive?: boolean;
  liveUrl?: string; // YouTube/Stream link bei Speeches/Pressers
};

type DaySchedule = { dayLabel: string; dateLabel: string; events: EventRow[] };

// Wirtschaftskalender – im Stil eines bekannten Forex-Kalenders, eigene Marke
const SCHEDULE: DaySchedule[] = [
  {
    dayLabel: "Heute",
    dateLabel: "Mo, 25. Mai",
    events: [
      { time: "08:30", currency: "EUR", impact: "medium", title: "ifo Geschäftsklima", actual: "87.4", forecast: "87.0", previous: "86.9" },
      { time: "13:30", currency: "USD", impact: "high", title: "Core PCE Price Index m/m", forecast: "0.3%", previous: "0.2%" },
      { time: "15:00", currency: "USD", impact: "high", title: "FOMC Member Powell Speaks", isLive: true, liveUrl: "https://www.youtube.com/@federalreserve/live" },
      { time: "16:30", currency: "GBP", impact: "low", title: "BoE Gov Bailey Speaks", isLive: true, liveUrl: "https://www.youtube.com/@bankofengland/live" },
      { time: "22:45", currency: "NZD", impact: "medium", title: "Trade Balance", forecast: "0.45B", previous: "0.38B" },
    ],
  },
  {
    dayLabel: "Morgen",
    dateLabel: "Di, 26. Mai",
    events: [
      { time: "All Day", currency: "USD", impact: "holiday", title: "Bank Holiday" },
      { time: "01:30", currency: "AUD", impact: "high", title: "CPI y/y", forecast: "3.4%", previous: "3.5%" },
      { time: "10:00", currency: "EUR", impact: "medium", title: "ECB Financial Stability Review" },
      { time: "14:00", currency: "USD", impact: "high", title: "CB Consumer Confidence", forecast: "104.2", previous: "97.0" },
    ],
  },
  {
    dayLabel: "Mittwoch",
    dateLabel: "Mi, 27. Mai",
    events: [
      { time: "Tentative", currency: "JPY", impact: "medium", title: "BOJ Core CPI y/y", forecast: "2.0%", previous: "2.2%" },
      { time: "16:00", currency: "CAD", impact: "high", title: "BoC Rate Statement", isLive: true, liveUrl: "https://www.youtube.com/@bankofcanada/live" },
      { time: "18:00", currency: "USD", impact: "medium", title: "Beige Book" },
    ],
  },
];

// Eigene Headlines/News (ersetzt klassische Newswire-Marken)
type News = { cat: string; title: string; src: string; time: string; change: number };
const POOL: News[] = [
  { cat: "Crypto", title: "Bitcoin durchbricht $98k — Volumen explodiert", src: "Marketwire", time: "vor 12 Min", change: 4.2 },
  { cat: "Crypto", title: "Ethereum ETF-Zuflüsse auf Wochen-Hoch", src: "ChainPulse", time: "vor 4 Std", change: 2.1 },
  { cat: "Forex", title: "EUR/USD fällt nach EZB-Statement", src: "FX Wire", time: "vor 28 Min", change: -0.8 },
  { cat: "Forex", title: "GBP/JPY mit starkem Ausbruch — BoJ im Fokus", src: "FX Wire", time: "vor 1 Std", change: 1.2 },
  { cat: "Aktien", title: "Nasdaq erreicht neues All-Time-High", src: "Equity Daily", time: "vor 1 Std", change: 1.9 },
  { cat: "Aktien", title: "NVIDIA mit überraschend starken Earnings", src: "Equity Daily", time: "vor 2 Std", change: 5.7 },
  { cat: "Indizes", title: "S&P 500 schließt erneut im Plus", src: "Market Pulse", time: "vor 45 Min", change: 0.9 },
  { cat: "Indizes", title: "DAX überspringt die 20.000er Marke", src: "Market Pulse", time: "vor 1 Std", change: 1.1 },
  { cat: "Futures", title: "NQ-Futures rallye nach CPI-Daten", src: "Futures Desk", time: "vor 22 Min", change: 1.8 },
  { cat: "Futures", title: "Crude Oil springt nach OPEC+ Meeting", src: "Futures Desk", time: "vor 3 Std", change: 2.9 },
  { cat: "Optionen", title: "Ungewöhnliche Call-Aktivität in TSLA", src: "Flow Tracker", time: "vor 35 Min", change: 3.1 },
  { cat: "Rohstoffe", title: "Gold konsolidiert bei $2680", src: "Metals Brief", time: "vor 2 Std", change: 0.3 },
  { cat: "Economy", title: "Fed signalisiert weitere Zinssenkung im Q1", src: "Macro Today", time: "vor 3 Std", change: 0 },
];

const IMPACT_FILTERS: { key: Impact | "all"; label: string }[] = [
  { key: "all", label: "Alle" },
  { key: "high", label: "Hoch" },
  { key: "medium", label: "Mittel" },
  { key: "low", label: "Niedrig" },
];

function NewsPage() {
  const [userMarkets, setUserMarkets] = useState<string[]>([]);
  const [tab, setTab] = useState<"calendar" | "headlines">("calendar");
  const [impactFilter, setImpactFilter] = useState<Impact | "all">("all");
  const [cat, setCat] = useState<string>("Für dich");
  const fearGreed = 72;

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return;
      const { data } = await supabase.from("profiles").select("onboarding_data").eq("id", u.user.id).maybeSingle();
      const raw = (data?.onboarding_data as { markets?: string[] } | null)?.markets ?? [];
      setUserMarkets(raw);
    })();
  }, []);

  const cats = useMemo(() => {
    const allCats = Array.from(new Set(POOL.map((p) => p.cat)));
    const userOrdered = userMarkets.filter((m) => allCats.includes(m));
    const rest = allCats.filter((c) => !userOrdered.includes(c));
    return ["Für dich", ...userOrdered, ...rest, "Economy"].filter((c, i, arr) => arr.indexOf(c) === i);
  }, [userMarkets]);

  const filteredHeadlines = useMemo(() => {
    if (cat === "Für dich") {
      if (userMarkets.length === 0) return POOL;
      return POOL.filter((n) => userMarkets.includes(n.cat) || n.cat === "Economy");
    }
    return POOL.filter((n) => n.cat === cat);
  }, [cat, userMarkets]);

  const filteredSchedule = useMemo(() => {
    if (impactFilter === "all") return SCHEDULE;
    return SCHEDULE.map((d) => ({ ...d, events: d.events.filter((e) => e.impact === impactFilter) })).filter((d) => d.events.length);
  }, [impactFilter]);

  return (
    <div className="px-5 pt-14 pb-32">
      <div className="mb-6">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Market</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">News & Kalender</h1>
        {userMarkets.length > 0 && (
          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Sparkles className="h-3 w-3 text-primary" />
            Angepasst auf {userMarkets.join(" · ")}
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

      {/* Tabs */}
      <div className="glass mb-4 flex rounded-2xl p-1">
        {[
          { k: "calendar", l: "Kalender", icon: Calendar },
          { k: "headlines", l: "Headlines", icon: Radio },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.k;
          return (
            <button
              key={t.k}
              onClick={() => setTab(t.k as typeof tab)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                active ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.l}
            </button>
          );
        })}
      </div>

      {tab === "calendar" ? (
        <>
          {/* Impact filter */}
          <div className="mb-4 flex items-center gap-2 overflow-x-auto scrollbar-hide">
            <Filter className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            {IMPACT_FILTERS.map((f) => (
              <button
                key={f.key}
                onClick={() => setImpactFilter(f.key)}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-all ${
                  impactFilter === f.key ? "bg-primary text-primary-foreground" : "glass text-muted-foreground"
                }`}
              >
                {f.key !== "all" && <ImpactDot impact={f.key as Impact} />}
                {f.label}
              </button>
            ))}
          </div>

          <div className="space-y-5">
            {filteredSchedule.map((day) => (
              <section key={day.dateLabel}>
                <div className="mb-2 flex items-baseline justify-between px-1">
                  <h2 className="text-sm font-bold tracking-tight">{day.dayLabel}</h2>
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{day.dateLabel}</p>
                </div>
                <div className="glass overflow-hidden rounded-3xl">
                  {day.events.map((e, i) => (
                    <EventItem key={i} e={e} divider={i !== 0} />
                  ))}
                </div>
              </section>
            ))}
            {filteredSchedule.length === 0 && (
              <p className="py-10 text-center text-sm text-muted-foreground">Keine Events für diesen Filter.</p>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="-mx-5 mb-4 flex gap-2 overflow-x-auto px-5 scrollbar-hide">
            {cats.map((c) => (
              <button
                key={c}
                onClick={() => setCat(c)}
                className={`flex-shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                  cat === c ? "bg-primary text-primary-foreground" : "glass text-muted-foreground"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="space-y-3">
            {filteredHeadlines.map((n, i) => (
              <article key={i} className="glass rounded-3xl p-4">
                <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
                  <span className="text-primary">{n.cat}</span>
                  <span>{n.time}</span>
                </div>
                <h3 className="mt-2 text-sm font-semibold leading-snug">{n.title}</h3>
                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{n.src}</span>
                  {n.change !== 0 && (
                    <span className={`flex items-center gap-1 font-semibold ${n.change > 0 ? "text-success" : "text-destructive"}`}>
                      {n.change > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                      {n.change > 0 ? "+" : ""}{n.change}%
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function ImpactDot({ impact }: { impact: Impact }) {
  const cls =
    impact === "high"
      ? "bg-destructive"
      : impact === "medium"
      ? "bg-[oklch(0.78_0.15_70)]"
      : impact === "low"
      ? "bg-success"
      : "bg-muted-foreground";
  return <span className={`inline-block h-2 w-2 rounded-full ${cls}`} />;
}

function EventItem({ e, divider }: { e: EventRow; divider: boolean }) {
  const isHoliday = e.impact === "holiday";
  return (
    <div className={`px-4 py-3 ${divider ? "border-t border-white/5" : ""}`}>
      <div className="flex items-start gap-3">
        <div className="w-14 shrink-0">
          <p className="text-[11px] font-semibold tabular-nums text-foreground">{e.time}</p>
        </div>
        <div className="flex w-10 shrink-0 items-center gap-1.5">
          <span className="text-[11px] font-bold text-muted-foreground">{e.currency}</span>
        </div>
        <div className="flex shrink-0 items-center pt-1">
          <ImpactDot impact={e.impact} />
        </div>
        <div className="min-w-0 flex-1">
          <p className={`text-[13px] font-medium leading-snug ${isHoliday ? "text-muted-foreground italic" : "text-foreground"}`}>
            {e.title}
          </p>
          {e.isLive && (
            <a
              href={e.liveUrl}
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
              Stream öffnen
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
          )}
          {(e.actual || e.forecast || e.previous) && (
            <div className="mt-1.5 flex gap-3 text-[10px] tabular-nums">
              {e.actual && (
                <span>
                  <span className="text-muted-foreground">Akt </span>
                  <span className="font-semibold text-primary">{e.actual}</span>
                </span>
              )}
              {e.forecast && (
                <span>
                  <span className="text-muted-foreground">Prog </span>
                  <span className="font-semibold text-foreground">{e.forecast}</span>
                </span>
              )}
              {e.previous && (
                <span>
                  <span className="text-muted-foreground">Vorher </span>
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
