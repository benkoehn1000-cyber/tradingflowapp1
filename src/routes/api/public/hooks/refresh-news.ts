import { createFileRoute } from "@tanstack/react-router";
import { getEconomicCalendar } from "@/lib/calendar.functions";
import { getNewsFeed } from "@/lib/news-feed.functions";

// Cron-getriggerter Endpunkt: lädt News + Wirtschaftskalender und speichert
// sie zentral in der news_cache-Tabelle, damit alle Nutzer dieselben Daten
// per Realtime sofort bekommen, ohne sie selbst zu laden.
export const Route = createFileRoute("/api/public/hooks/refresh-news")({
  server: {
    handlers: {
      POST: async () => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const results: Record<string, { ok: boolean; count?: number; error?: string }> = {};

        // Calendar
        try {
          const cal = await getEconomicCalendar();
          const { error } = await supabaseAdmin
            .from("news_cache")
            .upsert(
              { key: "calendar", data: cal as unknown as object, updated_at: new Date().toISOString() },
              { onConflict: "key" },
            );
          if (error) throw error;
          results.calendar = { ok: true, count: cal.events.length };
        } catch (e) {
          results.calendar = { ok: false, error: e instanceof Error ? e.message : String(e) };
        }

        // News Feed
        try {
          const feed = await getNewsFeed();
          const { error } = await supabaseAdmin
            .from("news_cache")
            .upsert(
              { key: "feed", data: feed as unknown as object, updated_at: new Date().toISOString() },
              { onConflict: "key" },
            );
          if (error) throw error;
          results.feed = { ok: true, count: feed.items.length };
        } catch (e) {
          results.feed = { ok: false, error: e instanceof Error ? e.message : String(e) };
        }

        return Response.json({ ok: true, results, at: new Date().toISOString() });
      },
      GET: async () => {
        // Erlaubt manuelles Triggern im Browser zum Testen
        return Response.json({ hint: "POST this endpoint to refresh news cache" });
      },
    },
  },
});
