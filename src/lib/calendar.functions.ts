import { createServerFn } from "@tanstack/react-start";
import { setResponseHeaders } from "@tanstack/react-start/server";

export type CalendarEvent = {
  title: string;
  country: string;
  date: string;
  impact: "High" | "Medium" | "Low" | "Holiday" | string;
  forecast: string;
  previous: string;
};

const FEEDS = [
  "https://nfs.faireconomy.media/ff_calendar_lastweek.json",
  "https://nfs.faireconomy.media/ff_calendar_thisweek.json",
  "https://nfs.faireconomy.media/ff_calendar_nextweek.json",
];

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

// Module-level cache to soften 429 rate limits between requests
type CacheEntry = { at: number; events: CalendarEvent[] };
const cache = new Map<string, CacheEntry>();
const TTL = 15 * 60 * 1000; // 15 min

async function fetchFeed(url: string): Promise<CalendarEvent[]> {
  const cached = cache.get(url);
  const fresh = cached && Date.now() - cached.at < TTL;
  if (fresh) return cached!.events;

  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": UA,
        Accept: "application/json,text/plain,*/*",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });
    if (!res.ok) {
      // Serve stale on failure
      if (cached) return cached.events;
      return [];
    }
    const events = (await res.json()) as CalendarEvent[];
    cache.set(url, { at: Date.now(), events });
    return events;
  } catch {
    if (cached) return cached.events;
    return [];
  }
}

export const getEconomicCalendar = createServerFn({ method: "GET" }).handler(async () => {
  try {
    // Sequential to avoid the upstream rate limiter hitting all 3 at once
    const all: CalendarEvent[] = [];
    for (const url of FEEDS) {
      const list = await fetchFeed(url);
      all.push(...list);
    }

    // Dedupe by date|title|country
    const seen = new Set<string>();
    const merged: CalendarEvent[] = [];
    for (const e of all) {
      const key = `${e.date}|${e.title}|${e.country}`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(e);
    }

    // Filter to ±14 days around now
    const now = Date.now();
    const WINDOW = 14 * 24 * 60 * 60 * 1000;
    const events = merged
      .filter((e) => {
        const t = new Date(e.date).getTime();
        return Number.isFinite(t) && t >= now - WINDOW && t <= now + WINDOW;
      })
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    setResponseHeaders(
      new Headers({ "Cache-Control": "public, max-age=600, stale-while-revalidate=3600" }),
    );
    return { events, error: null as string | null };
  } catch (e) {
    return { events: [] as CalendarEvent[], error: e instanceof Error ? e.message : "Unknown error" };
  }
});
