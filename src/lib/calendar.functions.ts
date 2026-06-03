import { createServerFn } from "@tanstack/react-start";
import { setResponseHeaders } from "@tanstack/react-start/server";

export type CalendarEvent = {
  id: string;
  title: string;
  country: string;
  date: string;
  impact: "High" | "Medium" | "Low" | "Holiday" | string;
  forecast: string;
  previous: string;
  actual: string;
};

type RawEvent = {
  title?: string;
  country?: string;
  date?: string;
  impact?: string;
  forecast?: string;
  previous?: string;
  actual?: string;
};

// Only `thisweek` is published on this CDN — last/next week endpoints 404.
const FEEDS = [
  "https://nfs.faireconomy.media/ff_calendar_thisweek.json",
];

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

// Module-level cache to soften 429 rate limits (worker IPs are aggressively throttled by this CDN)
type CacheEntry = { at: number; events: CalendarEvent[] };
const cache = new Map<string, CacheEntry>();
const TTL = 5 * 60 * 1000; // 5 min — protect upstream from worker fanout
const STALE_TTL = 6 * 60 * 60 * 1000; // serve stale up to 6 h on failure

function makeId(e: RawEvent): string {
  // Stable synthetic ID — survives feed reordering & dedupes overlap between weekly feeds
  return `${e.date ?? ""}|${e.country ?? ""}|${e.title ?? ""}|${e.impact ?? ""}`;
}

function normalize(raw: RawEvent): CalendarEvent | null {
  if (!raw || !raw.date || !raw.title) return null;
  const t = new Date(raw.date).getTime();
  if (!Number.isFinite(t)) return null;
  return {
    id: makeId(raw),
    title: String(raw.title),
    country: String(raw.country ?? ""),
    date: new Date(t).toISOString(),
    impact: String(raw.impact ?? ""),
    forecast: String(raw.forecast ?? ""),
    previous: String(raw.previous ?? ""),
    actual: String(raw.actual ?? ""),
  };
}

async function fetchWithRetry(url: string, attempts = 3): Promise<RawEvent[] | null> {
  let lastStatus = 0;
  let lastErr: string | null = null;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": UA,
          Accept: "application/json,text/plain,*/*",
          "Accept-Language": "en-US,en;q=0.9",
        },
      });
      lastStatus = res.status;
      if (res.status === 429 || res.status >= 500) {
        await new Promise((r) => setTimeout(r, 400 * (i + 1)));
        continue;
      }
      if (!res.ok) {
        console.error(`[calendar] ${url} -> HTTP ${res.status}`);
        return null;
      }
      const text = await res.text();
      try {
        const json = JSON.parse(text) as RawEvent[];
        return Array.isArray(json) ? json : [];
      } catch (e) {
        console.error(`[calendar] parse fail ${url}: ${(e as Error).message}; head=${text.slice(0, 160)}`);
        return null;
      }
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e);
      await new Promise((r) => setTimeout(r, 400 * (i + 1)));
    }
  }
  console.error(`[calendar] gave up ${url} status=${lastStatus} err=${lastErr}`);
  return null;
}

async function fetchFeed(url: string): Promise<CalendarEvent[]> {
  const cached = cache.get(url);
  if (cached && Date.now() - cached.at < TTL) return cached.events;

  const raw = await fetchWithRetry(url);
  if (raw === null) {
    if (cached && Date.now() - cached.at < STALE_TTL) return cached.events;
    return [];
  }

  const events = raw.map(normalize).filter((e): e is CalendarEvent => e !== null);
  cache.set(url, { at: Date.now(), events });
  return events;
}

export const getEconomicCalendar = createServerFn({ method: "GET" }).handler(async () => {
  try {
    // Parallel fetch — each has its own retry + stale cache fallback
    const results = await Promise.all(FEEDS.map((u) => fetchFeed(u)));
    const all = results.flat();

    // Dedupe by stable ID
    const byId = new Map<string, CalendarEvent>();
    for (const e of all) {
      const existing = byId.get(e.id);
      // Prefer entries that have actual/forecast/previous values filled
      if (!existing) {
        byId.set(e.id, e);
        continue;
      }
      const score = (x: CalendarEvent) =>
        (x.actual ? 1 : 0) + (x.forecast ? 1 : 0) + (x.previous ? 1 : 0);
      if (score(e) > score(existing)) byId.set(e.id, e);
    }

    // Window: -7 days .. +14 days
    const now = Date.now();
    const PAST = 7 * 24 * 60 * 60 * 1000;
    const FUTURE = 14 * 24 * 60 * 60 * 1000;
    const events = Array.from(byId.values())
      .filter((e) => {
        const t = new Date(e.date).getTime();
        return Number.isFinite(t) && t >= now - PAST && t <= now + FUTURE;
      })
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    setResponseHeaders(
      new Headers({
        // Short edge cache; client will also refetch on its own interval
        "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
      }),
    );
    return { events, error: null as string | null, fetchedAt: new Date().toISOString() };
  } catch (e) {
    return {
      events: [] as CalendarEvent[],
      error: e instanceof Error ? e.message : "Unknown error",
      fetchedAt: new Date().toISOString(),
    };
  }
});
