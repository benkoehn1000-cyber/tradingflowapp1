import { createFileRoute } from "@tanstack/react-router";
import { VAPID_PUBLIC_KEY, VAPID_SUBJECT } from "@/lib/vapid";
import { sendWebPush } from "@/lib/webpush.server";

// Hourly cron endpoint. For each subscription whose local time is currently
// 00:xx, sends a daily summary push (and on Sundays a weekly summary).
// Avoids duplicates via last_daily_at / last_weekly_at.

export const Route = createFileRoute("/api/public/hooks/send-summaries")({
  server: {
    handlers: {
      POST: async ({ request }) => run(request),
    },
  },
});

function verifyCron(request: Request): Response | null {
  const secret = process.env.CRON_SECRET;
  if (!secret) return new Response("CRON_SECRET not configured", { status: 500 });
  const auth = request.headers.get("authorization") || "";
  const expected = `Bearer ${secret}`;
  if (auth.length !== expected.length) return new Response("Unauthorized", { status: 401 });
  let diff = 0;
  for (let i = 0; i < auth.length; i++) diff |= auth.charCodeAt(i) ^ expected.charCodeAt(i);
  if (diff !== 0) return new Response("Unauthorized", { status: 401 });
  return null;
}

async function run(request: Request) {
  const unauth = verifyCron(request);
  if (unauth) return unauth;
  const url = new URL(request.url);
  const kind = (url.searchParams.get("kind") || "all").toLowerCase();
  const isTest = url.searchParams.get("test") === "1";
  const doDaily = kind === "all" || kind === "daily";
  const doNews = false;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const publicKey = process.env.VAPID_PUBLIC_KEY || VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY!;
    const subject = process.env.VAPID_SUBJECT || VAPID_SUBJECT;
    if (!publicKey || !privateKey) {
      return new Response("VAPID keys missing", { status: 500 });
    }
    const vapid = { publicKey, privateKey, subject };

    const { data: subs, error } = await supabaseAdmin
      .from("push_subscriptions")
      .select("*");
    if (error) throw error;

    if (isTest) {
      let testSent = 0;
      const errors: any[] = [];
      for (const s of subs ?? []) {
        const res = await sendWebPush(
          vapid,
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({
            title: "🔔 Test push",
            body: "Wenn du das siehst, funktionieren Push-Nachrichten.",
            url: "/dashboard",
          }),
        );
        if (res.ok) {
          testSent++;
        } else {
          errors.push({ statusCode: res.status, body: (res.body || "").slice(0, 200) });
          if (res.status === 404 || res.status === 410) {
            await supabaseAdmin.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
          }
        }
      }
      return Response.json({ ok: true, test: true, sent: testSent, checked: subs?.length ?? 0, errors });
    }




    const now = new Date();
    let sent = 0;

    for (const s of subs ?? []) {
      const tz = s.timezone || "UTC";
      let localHour = 0;
      let localWeekday = 0;
      let localDateKey = "";
      try {
        const parts = new Intl.DateTimeFormat("en-US", {
          timeZone: tz,
          hour: "numeric",
          weekday: "short",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour12: false,
        }).formatToParts(now);
        const get = (t: string) => parts.find((p) => p.type === t)?.value || "";
        localHour = Number(get("hour"));
        const wd = get("weekday");
        localWeekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(wd);
        localDateKey = `${get("year")}-${get("month")}-${get("day")}`;
      } catch {
        continue;
      }
      // Trigger window: only when local hour is 0 (midnight)
      if (localHour !== 0) continue;

      const wantDaily =
        doDaily &&
        s.daily_enabled &&
        (!s.last_daily_at ||
          dateKeyInTz(new Date(s.last_daily_at), tz) !== localDateKey);

      const wantWeekly =
        doDaily &&
        s.weekly_enabled &&
        localWeekday === 0 &&
        (!s.last_weekly_at ||
          isoWeekKeyInTz(new Date(s.last_weekly_at), tz) !==
            isoWeekKeyInTz(now, tz));

      const wantNews =
        doNews &&
        (!s.last_news_at ||
          dateKeyInTz(new Date(s.last_news_at), tz) !== localDateKey);

      const wantGoals = doDaily && s.goal_reminders_enabled;

      if (!wantDaily && !wantWeekly && !wantNews && !wantGoals) continue;

      // Compute yesterday / last 7 days P&L in the user's tz
      const dayStartUtc = startOfLocalDayUtc(now, tz, -1); // yesterday 00:00
      const dayEndUtc = startOfLocalDayUtc(now, tz, 0); // today 00:00
      const weekStartUtc = startOfLocalDayUtc(now, tz, -7);

      const { data: trades } = await supabaseAdmin
        .from("trades")
        .select("id, pnl, outcome, traded_at")
        .eq("user_id", s.user_id)
        .gte("traded_at", weekStartUtc.toISOString())
        .lt("traded_at", dayEndUtc.toISOString())
        .order("traded_at", { ascending: false });

      const all = trades ?? [];
      const dayTrades = all.filter(
        (t) =>
          new Date(t.traded_at) >= dayStartUtc &&
          new Date(t.traded_at) < dayEndUtc,
      );

      const send = async (title: string, body: string, url: string = "/dashboard") => {
        const res = await sendWebPush(
          vapid,
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ title, body, url }),
        );
        if (res.ok) {
          sent++;
          return true;
        }
        if (res.status === 404 || res.status === 410) {
          await supabaseAdmin
            .from("push_subscriptions")
            .delete()
            .eq("endpoint", s.endpoint);
        } else {
          console.error("push send failed", res.status, res.body);
        }
        return false;
      };


      if (wantDaily) {
        const pnl = sum(dayTrades.map((t) => Number(t.pnl) || 0));
        const wins = dayTrades.filter((t) => t.outcome === "win").length;
        const latestTradeId = dayTrades[0]?.id;
        const body =
          dayTrades.length === 0
            ? "No trades logged yesterday. New day, fresh charts."
            : `${dayTrades.length} trade${dayTrades.length === 1 ? "" : "s"} · ${wins} win${wins === 1 ? "" : "s"} · P&L ${fmt(pnl)}`;
        const title =
          dayTrades.length === 0
            ? "☀️ New trading day"
            : pnl >= 0
              ? `☀️ Yesterday was a great day: ${fmt(pnl)}`
              : `☀️ Yesterday's recap: ${fmt(pnl)}`;
        const targetUrl = latestTradeId ? `/journal/${latestTradeId}` : "/journal";
        const delivered = await send(title, body, targetUrl);
        if (delivered) {
          await supabaseAdmin
            .from("push_subscriptions")
            .update({ last_daily_at: now.toISOString() })
            .eq("endpoint", s.endpoint);
        }
      }

      if (wantNews) {
        const delivered = await send(
          "📰 This is today's news",
          "Tap to read the top stories shaping markets today.",
          "/news",
        );
        if (delivered) {
          await supabaseAdmin
            .from("push_subscriptions")
            .update({ last_news_at: now.toISOString() })
            .eq("endpoint", s.endpoint);
        }
      }


      if (wantWeekly) {
        const pnl = sum(all.map((t) => Number(t.pnl) || 0));
        const wins = all.filter((t) => t.outcome === "win").length;
        const wr = all.length ? Math.round((wins / all.length) * 100) : 0;
        const body =
          all.length === 0
            ? "No trades this week. Plan the next one."
            : `${all.length} trades · ${wr}% win rate · P&L ${fmt(pnl)}`;
        const title = `📈 Week recap: ${fmt(pnl)}`;
        const delivered = await send(title, body, "/dashboard");
        if (delivered) {
          await supabaseAdmin
            .from("push_subscriptions")
            .update({ last_weekly_at: now.toISOString() })
            .eq("endpoint", s.endpoint);
        }
      }

      // Goal deadline reminders: at local midnight, warn when <=10% time left (ceil)
      if (wantGoals) {
        const { data: goals } = await supabaseAdmin
          .from("user_goals")
          .select("id, title, target_days, created_at, last_reminder_at")
          .eq("user_id", s.user_id)
          .is("completed_at", null);

        for (const g of goals ?? []) {
          const created = new Date(g.created_at).getTime();
          const goalEnd = created + g.target_days * 86400000;
          const elapsed = (now.getTime() - created) / 86400000;
          const daysLeft = Math.max(0, Math.ceil(g.target_days - elapsed));
          const lastRem = g.last_reminder_at ? new Date(g.last_reminder_at).getTime() : 0;

          // Expired: time's up, not completed, not yet notified about expiry
          if (elapsed >= g.target_days) {
            if (lastRem >= goalEnd) continue;
            const title = "⌛ Your goal has expired";
            const body = `"${g.title}" — time's up. Tap to extend the deadline or mark it done.`;
            await send(title, body, "/goals");
            await supabaseAdmin
              .from("user_goals")
              .update({ last_reminder_at: now.toISOString() })
              .eq("id", g.id);
            continue;
          }

          // Final-stretch reminder: <=10% time left (rounded up), once per day
          const threshold = Math.max(1, Math.ceil(g.target_days * 0.1));
          if (daysLeft > threshold) continue;
          if (g.last_reminder_at && dateKeyInTz(new Date(g.last_reminder_at), tz) === localDateKey) continue;

          const title =
            daysLeft === 1
              ? "⏰ Last day for your goal"
              : `⏳ Only ${daysLeft} days left for your goal`;
          const body = `"${g.title}" — ${daysLeft} of ${g.target_days} day${daysLeft === 1 ? "" : "s"} left. Stay on track.`;
          await send(title, body, "/goals");
          await supabaseAdmin
            .from("user_goals")
            .update({ last_reminder_at: now.toISOString() })
            .eq("id", g.id);
        }

      }
    }


    return Response.json({ ok: true, sent, checked: subs?.length ?? 0 });
  } catch (err: any) {
    console.error("send-summaries error", err);
    return new Response(JSON.stringify({ ok: false, error: String(err?.message || err) }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}

function sum(xs: number[]) {
  return xs.reduce((a, b) => a + b, 0);
}

function fmt(n: number) {
  const sign = n > 0 ? "+" : n < 0 ? "-" : "";
  return `${sign}$${Math.abs(n).toFixed(2)}`;
}

function dateKeyInTz(date: Date, tz: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value || "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function isoWeekKeyInTz(date: Date, tz: string) {
  // Approximate ISO week using local date in tz
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const y = get("year");
  const m = get("month");
  const d = get("day");
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayNum = (dt.getUTCDay() + 6) % 7;
  dt.setUTCDate(dt.getUTCDate() - dayNum + 3);
  const firstThursday = new Date(Date.UTC(dt.getUTCFullYear(), 0, 4));
  const week =
    1 + Math.round(((dt.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
  return `${dt.getUTCFullYear()}-W${week}`;
}

function startOfLocalDayUtc(now: Date, tz: string, dayOffset: number) {
  // Find UTC instant for local 00:00 of (today + dayOffset) in tz
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const y = get("year");
  const m = get("month");
  const d = get("day");
  // Start from midnight UTC of that local calendar day, then correct by tz offset
  const localMidnightAsUtc = new Date(Date.UTC(y, m - 1, d + dayOffset, 0, 0, 0));
  // What is "localMidnightAsUtc" rendered as in tz? compute offset diff.
  const tzString = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour: "numeric",
    hour12: false,
    timeZoneName: "shortOffset",
  })
    .formatToParts(localMidnightAsUtc)
    .find((p) => p.type === "timeZoneName")?.value || "GMT";
  const match = /GMT([+-]\d{1,2})(?::?(\d{2}))?/.exec(tzString);
  let offsetMin = 0;
  if (match) {
    const h = parseInt(match[1], 10);
    const mm = match[2] ? parseInt(match[2], 10) : 0;
    offsetMin = h * 60 + (h < 0 ? -mm : mm);
  }
  return new Date(localMidnightAsUtc.getTime() - offsetMin * 60000);
}
