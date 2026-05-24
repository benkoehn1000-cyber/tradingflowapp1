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

export const getEconomicCalendar = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const res = await fetch("https://nfs.faireconomy.media/ff_calendar_thisweek.json", {
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    if (!res.ok) return { events: [] as CalendarEvent[], error: `Feed error ${res.status}` };
    const events = (await res.json()) as CalendarEvent[];
    // Cache at the edge for 10 min, allow stale-while-revalidate for 1 hour
    setResponseHeaders(
      new Headers({ "Cache-Control": "public, max-age=600, stale-while-revalidate=3600" }),
    );
    return { events, error: null as string | null };
  } catch (e) {
    return { events: [] as CalendarEvent[], error: e instanceof Error ? e.message : "Unknown error" };
  }
});
