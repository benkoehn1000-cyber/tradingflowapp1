import { createFileRoute } from "@tanstack/react-router";
import { VAPID_PUBLIC_KEY, VAPID_SUBJECT } from "@/lib/vapid";
import { sendWebPush } from "@/lib/webpush.server";

// Cron-getriggerter Endpunkt (jede Minute): findet Wirtschaftskalender-Events,
// die in 5 Minuten oder gerade jetzt anstehen, und schickt Push-Nachrichten —
// dazu neue Items aus dem News-Feed. Respektiert pro User die Settings:
//   - news_alerts_enabled (Master-Schalter)
//   - news_calendar_enabled / news_feed_enabled (pro Kategorie)
//   - news_prefs.impactFilter / selectedCurrencies / customCurrencies (Kalender)
//   - news_prefs.feedSources (Feed-Quellen)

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
  feedSources?: string[];
};

const I18N: Record<string, {
  calNowTitle: (impact: string) => string;
  calPreTitle: (impact: string) => string;
  calBody: (ev: CalendarEvent) => string;
  feedTitle: (source: string) => string;
}> = {
  en: {
    calNowTitle: (i) => (i === "High" ? "⚠️ High-impact news now" : "📰 News release now"),
    calPreTitle: (i) => (i === "High" ? "⏰ High-impact news in 5 min" : "⏰ News in 5 min"),
    calBody: (e) => `${e.country} — ${e.title}`,
    feedTitle: (s) => `📰 ${s}`,
  },
  de: {
    calNowTitle: (i) => (i === "High" ? "⚠️ Wichtige News jetzt" : "📰 News-Veröffentlichung jetzt"),
    calPreTitle: (i) => (i === "High" ? "⏰ Wichtige News in 5 Min" : "⏰ News in 5 Min"),
    calBody: (e) => `${e.country} — ${e.title}`,
    feedTitle: (s) => `📰 ${s}`,
  },
  es: {
    calNowTitle: (i) => (i === "High" ? "⚠️ Noticias de alto impacto ahora" : "📰 Publicación de noticias ahora"),
    calPreTitle: (i) => (i === "High" ? "⏰ Noticias de alto impacto en 5 min" : "⏰ Noticias en 5 min"),
    calBody: (e) => `${e.country} — ${e.title}`,
    feedTitle: (s) => `📰 ${s}`,
  },
  fr: {
    calNowTitle: (i) => (i === "High" ? "⚠️ Actu à fort impact maintenant" : "📰 Publication d'actualité"),
    calPreTitle: (i) => (i === "High" ? "⏰ Actu à fort impact dans 5 min" : "⏰ Actu dans 5 min"),
    calBody: (e) => `${e.country} — ${e.title}`,
    feedTitle: (s) => `📰 ${s}`,
  },
  it: {
    calNowTitle: (i) => (i === "High" ? "⚠️ Notizie ad alto impatto ora" : "📰 Pubblicazione di notizie"),
    calPreTitle: (i) => (i === "High" ? "⏰ Notizie ad alto impatto tra 5 min" : "⏰ Notizie tra 5 min"),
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
  // Toleranzfenster (Minuten) für Cron-Drift, default 2.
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

    const { data: cacheRows } = await supabaseAdmin
      .from("news_cache")
      .select("key, data")
      .in("key", ["calendar", "feed"]);

    const calData = cacheRows?.find((r) => r.key === "calendar")?.data as
      | { events?: CalendarEvent[] } | null | undefined;
    const feedData = cacheRows?.find((r) => r.key === "feed")?.data as
      | { items?: FeedItem[] } | null | undefined;

    const events: CalendarEvent[] = (calData?.events ?? []).filter(
      (e) => e && e.date && e.impact && e.impact !== "Low" && e.impact !== "Holiday",
    );

    const now = Date.now();

    // (A) "Jetzt"-Events: t in [now-1min, now+windowMin]
    const calNowLo = now - 60_000;
    const calNowHi = now + windowMin * 60_000;
    const dueNow = events.filter((e) => {
      const t = new Date(e.date).getTime();
      return Number.isFinite(t) && t >= calNowLo && t <= calNowHi;
    });

    // (B) "In 5 Min"-Events: t in [now + (5-tol)min, now + (5+tol)min]
    const tolMs = windowMin * 60_000;
    const preLo = now + 5 * 60_000 - tolMs;
    const preHi = now + 5 * 60_000 + tolMs;
    const duePre = events.filter((e) => {
      const t = new Date(e.date).getTime();
      return Number.isFinite(t) && t >= preLo && t <= preHi;
    });

    // (C) Feed: items aus den letzten ~(windowMin+1) Minuten
    const feedWindowMs = (windowMin + 1) * 60_000;
    const recentFeed: FeedItem[] = (feedData?.items ?? [])
      .filter((it) => {
        if (!it || !it.id || !it.pubDate) return false;
        const t = new Date(it.pubDate).getTime();
        return Number.isFinite(t) && now - t <= feedWindowMs && t <= now + 60_000;
      })
      .slice(0, 20);

    if (dueNow.length === 0 && duePre.length === 0 && recentFeed.length === 0) {
      return Response.json({ ok: true, dueNow: 0, duePre: 0, feed: 0, sent: 0 });
    }

    const { data: subs, error: subsErr } = await supabaseAdmin
      .from("push_subscriptions")
      .select("endpoint, p256dh, auth, user_id, language, news_alerts_enabled, news_calendar_enabled, news_feed_enabled")
      .eq("news_alerts_enabled", true);
    if (subsErr) throw subsErr;
    if (!subs || subs.length === 0) {
      return Response.json({ ok: true, dueNow: dueNow.length, duePre: duePre.length, feed: recentFeed.length, sent: 0 });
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

    // Dedupe: Calendar now=ev.id, pre=ev.id+":pre", Feed="feed:"+id
    const eventIds = [
      ...dueNow.map((e) => e.id),
      ...duePre.map((e) => `${e.id}:pre`),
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
      const feedSources = prefs.feedSources && prefs.feedSources.length > 0 ? new Set(prefs.feedSources) : null;
      const t = tForLang(s.language || "en");
      const wantCal = s.news_calendar_enabled !== false;
      const wantFeed = s.news_feed_enabled !== false;
      let subDead = false;

      type Push = { evId: string; title: string; body: string };
      const queue: Push[] = [];

      if (wantCal) {
        for (const ev of dueNow) {
          if (!impactFilter.includes(ev.impact)) continue;
          if (selectedCurrencies.size > 0 && !selectedCurrencies.has(ev.country)) continue;
          queue.push({ evId: ev.id, title: t.calNowTitle(ev.impact), body: t.calBody(ev) });
        }
        for (const ev of duePre) {
          if (!impactFilter.includes(ev.impact)) continue;
          if (selectedCurrencies.size > 0 && !selectedCurrencies.has(ev.country)) continue;
          queue.push({ evId: `${ev.id}:pre`, title: t.calPreTitle(ev.impact), body: t.calBody(ev) });
        }
      }
      if (wantFeed) {
        for (const it of recentFeed) {
          if (feedSources && !feedSources.has(it.source)) continue;
          queue.push({ evId: `feed:${it.id}`, title: t.feedTitle(it.source || "News"), body: it.title });
        }
      }

      for (const p of queue) {
        const key = `${s.endpoint}|${p.evId}`;
        if (alreadySent.has(key)) continue;
        const res = await sendWebPush(
          vapid,
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ title: p.title, body: p.body, url: "/news" }),
        );
        if (res.ok) {
          sent++;
          logRows.push({ endpoint: s.endpoint, event_id: p.evId });
          alreadySent.add(key);
        } else if (res.status === 404 || res.status === 410) {
          await supabaseAdmin.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
          subDead = true;
          break;
        }
      }
      if (subDead) continue;
    }

    if (logRows.length > 0) {
      await supabaseAdmin.from("news_event_push_log").upsert(logRows, { onConflict: "endpoint,event_id" });
    }

    await supabaseAdmin
      .from("news_event_push_log")
      .delete()
      .lt("sent_at", new Date(now - 7 * 86400000).toISOString());

    return Response.json({ ok: true, dueNow: dueNow.length, duePre: duePre.length, feed: recentFeed.length, sent, subs: subs.length });
  } catch (err: unknown) {
    console.error("news-alerts error", err);
    return new Response(
      JSON.stringify({ ok: false, error: err instanceof Error ? err.message : String(err) }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
}
