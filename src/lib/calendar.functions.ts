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

export const getEconomicCalendar = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const results = await Promise.all(
      FEEDS.map(async (url) => {
        try {
          const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
          if (!res.ok) return [] as CalendarEvent[];
          return (await res.json()) as CalendarEvent[];
        } catch {
          return [] as CalendarEvent[];
        }
      }),
    );

    // Merge + dedupe by title|date|country
    const seen = new Set<string>();
    const merged: CalendarEvent[] = [];
    for (const list of results) {
      for (const e of list) {
        const key = `${e.date}|${e.title}|${e.country}`;
        if (seen.has(key)) continue;
        seen.add(key);
        merged.push(e);
      }
    }

    // Filter to ±14 days around now
    const now = Date.now();
    const TWO_WEEKS = 14 * 24 * 60 * 60 * 1000;
    const events = merged
      .filter((e) => {
        const t = new Date(e.date).getTime();
        return Number.isFinite(t) && t >= now - TWO_WEEKS && t <= now + TWO_WEEKS;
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
