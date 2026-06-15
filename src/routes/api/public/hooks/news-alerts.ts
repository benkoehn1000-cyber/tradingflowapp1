import { createFileRoute } from "@tanstack/react-router";
import { VAPID_PUBLIC_KEY, VAPID_SUBJECT } from "@/lib/vapid";
import { sendWebPush } from "@/lib/webpush.server";

// Cron-getriggerter Endpunkt (jede Minute): findet Wirtschaftskalender-Events,
// die gerade jetzt fällig sind, und schickt Push-Nachrichten an alle Nutzer,
// deren Filter (Impact + Währung) zum Event passen — in der Sprache, die der
// Nutzer in der App eingestellt hat.

export const Route = createFileRoute("/api/public/hooks/news-alerts")({
  server: {
    handlers: {
      POST: async ({ request }) => run(request),
      GET: async ({ request }) => run(request),
    },
  },
});

type CalendarEvent = {
  id: string;
  title: string;
  country: string;
  date: string;
  impact: string;
};

type FeedItem = {
  id: string;
  title: string;
  link: string;
  source: string;
  pubDate: string;
};

type NewsPrefs = {
  impactFilter?: string[];
  selectedCurrencies?: string[];
  customCurrencies?: string[];
};

const I18N: Record<string, {
  calTitle: (impact: string) => string;
  calBody: (ev: CalendarEvent) => string;
  feedTitle: (source: string) => string;
}> = {
  en: {
    calTitle: (impact) => (impact === "High" ? "⚠️ High-impact news now" : "📰 News release now"),
    calBody: (e) => `${e.country} — ${e.title}`,
    feedTitle: (s) => `📰 ${s}`,
  },
  de: {
    calTitle: (impact) => (impact === "High" ? "⚠️ Wichtige News jetzt" : "📰 News-Veröffentlichung jetzt"),
    calBody: (e) => `${e.country} — ${e.title}`,
    feedTitle: (s) => `📰 ${s}`,
  },
  es: {
    calTitle: (impact) => (impact === "High" ? "⚠️ Noticias de alto impacto ahora" : "📰 Publicación de noticias ahora"),
    calBody: (e) => `${e.country} — ${e.title}`,
    feedTitle: (s) => `📰 ${s}`,
  },
  fr: {
    calTitle: (impact) => (impact === "High" ? "⚠️ Actu à fort impact maintenant" : "📰 Publication d'actualité"),
    calBody: (e) => `${e.country} — ${e.title}`,
    feedTitle: (s) => `📰 ${s}`,
  },
  it: {
    calTitle: (impact) => (impact === "High" ? "⚠️ Notizie ad alto impatto ora" : "📰 Pubblicazione di notizie"),
    calBody: (e) => `${e.country} — ${e.title}`,
    feedTitle: (s) => `📰 ${s}`,
  },
};

function tForLang(lang: string) {
  const key = (lang || "en").slice(0, 2).toLowerCase();
  return I18N[key] || I18N.en;
}


async function run(request: Request) {
  const url = new URL(request.url);
  // Window in minutes around now to catch events. Default 2 (fires at the
  // scheduled minute and tolerates ±1 min cron drift).
  const windowMin = Math.max(1, Math.min(15, Number(url.searchParams.get("window") || "2")));

  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const publicKey = process.env.VAPID_PUBLIC_KEY || VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY!;
    const subject = process.env.VAPID_SUBJECT || VAPID_SUBJECT;
    if (!publicKey || !privateKey) {
      return new Response("VAPID keys missing", { status: 500 });
    }
    const vapid = { publicKey, privateKey, subject };

    // Load calendar + feed from news_cache (kept fresh by refresh-news cron)
    const { data: cacheRows } = await supabaseAdmin
      .from("news_cache")
      .select("key, data")
      .in("key", ["calendar", "feed"]);

    const calData = cacheRows?.find((r) => r.key === "calendar")?.data as
      | { events?: CalendarEvent[] }
      | null
      | undefined;
    const feedData = cacheRows?.find((r) => r.key === "feed")?.data as
      | { items?: FeedItem[] }
      | null
      | undefined;

    const events: CalendarEvent[] = (calData?.events ?? []).filter(
      (e) => e && e.date && e.impact && e.impact !== "Low" && e.impact !== "Holiday",
    );

    const now = Date.now();
    const calLo = now - 60_000; // up to 1 min ago
    const calHi = now + windowMin * 60_000;
    const dueEvents = events.filter((e) => {
      const t = new Date(e.date).getTime();
      return Number.isFinite(t) && t >= calLo && t <= calHi;
    });

    // Feed: news items published in the last ~(windowMin+1) minutes
    const feedWindowMs = (windowMin + 1) * 60_000;
    const recentFeed: FeedItem[] = (feedData?.items ?? [])
      .filter((it) => {
        if (!it || !it.id || !it.pubDate) return false;
        const t = new Date(it.pubDate).getTime();
        return Number.isFinite(t) && now - t <= feedWindowMs && t <= now + 60_000;
      })
      .slice(0, 20); // safety cap per run

    if (dueEvents.length === 0 && recentFeed.length === 0) {
      return Response.json({ ok: true, due: 0, feed: 0, sent: 0 });
    }

    // Load all subscriptions with news alerts enabled + their profiles' news_prefs
    const { data: subs, error: subsErr } = await supabaseAdmin
      .from("push_subscriptions")
      .select("endpoint, p256dh, auth, user_id, language, news_alerts_enabled")
      .eq("news_alerts_enabled", true);
    if (subsErr) throw subsErr;
    if (!subs || subs.length === 0) {
      return Response.json({ ok: true, due: dueEvents.length, feed: recentFeed.length, sent: 0 });
    }

    const userIds = Array.from(new Set(subs.map((s) => s.user_id)));
    const { data: profs } = await supabaseAdmin
      .from("profiles")
      .select("id, news_prefs")
      .in("id", userIds);
    const prefsByUser = new Map<string, NewsPrefs>();
    for (const p of profs ?? []) {
      prefsByUser.set(p.id as string, (p.news_prefs as NewsPrefs) ?? {});
    }

    // Load existing log entries for these events so we don't double-send.
    // Calendar event_id = ev.id ; Feed event_id = "feed:" + item.id
    const eventIds = [
      ...dueEvents.map((e) => e.id),
      ...recentFeed.map((it) => `feed:${it.id}`),
    ];
    const { data: existingLogs } = await supabaseAdmin
      .from("news_event_push_log")
      .select("endpoint, event_id")
      .in("event_id", eventIds);
    const alreadySent = new Set(
      (existingLogs ?? []).map((l) => `${l.endpoint}|${l.event_id}`),
    );

    let sent = 0;
    const logRows: { endpoint: string; event_id: string }[] = [];

    for (const s of subs) {
      const prefs = prefsByUser.get(s.user_id) ?? {};
      const impactFilter = prefs.impactFilter && prefs.impactFilter.length > 0 ? prefs.impactFilter : ["High", "Medium"];
      const selectedCurrencies = new Set([
        ...(prefs.selectedCurrencies ?? []),
        ...(prefs.customCurrencies ?? []),
      ]);
      const t = tForLang(s.language || "en");
      let subDead = false;

      // 1) Economic-calendar events fired right now
      for (const ev of dueEvents) {
        if (!impactFilter.includes(ev.impact)) continue;
        if (selectedCurrencies.size > 0 && !selectedCurrencies.has(ev.country)) continue;
        const key = `${s.endpoint}|${ev.id}`;
        if (alreadySent.has(key)) continue;

        const res = await sendWebPush(
          vapid,
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({
            title: t.calTitle(ev.impact),
            body: t.calBody(ev),
            url: "/news",
          }),
        );
        if (res.ok) {
          sent++;
          logRows.push({ endpoint: s.endpoint, event_id: ev.id });
          alreadySent.add(key);
        } else if (res.status === 404 || res.status === 410) {
          await supabaseAdmin.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
          subDead = true;
          break;
        }
      }
      if (subDead) continue;

      // 2) New feed items (RSS) — no impact/currency filter
      for (const it of recentFeed) {
        const evId = `feed:${it.id}`;
        const key = `${s.endpoint}|${evId}`;
        if (alreadySent.has(key)) continue;

        const res = await sendWebPush(
          vapid,
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({
            title: t.feedTitle(it.source || "News"),
            body: it.title,
            url: "/news",
          }),
        );
        if (res.ok) {
          sent++;
          logRows.push({ endpoint: s.endpoint, event_id: evId });
          alreadySent.add(key);
        } else if (res.status === 404 || res.status === 410) {
          await supabaseAdmin.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
          break;
        }
      }
    }

    if (logRows.length > 0) {
      await supabaseAdmin.from("news_event_push_log").upsert(logRows, { onConflict: "endpoint,event_id" });
    }

    // Best-effort cleanup of old log entries (>7 days)
    await supabaseAdmin
      .from("news_event_push_log")
      .delete()
      .lt("sent_at", new Date(now - 7 * 86400000).toISOString());

    return Response.json({ ok: true, due: dueEvents.length, feed: recentFeed.length, sent, subs: subs.length });

  } catch (err: unknown) {
    console.error("news-alerts error", err);
    return new Response(
      JSON.stringify({ ok: false, error: err instanceof Error ? err.message : String(err) }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}
