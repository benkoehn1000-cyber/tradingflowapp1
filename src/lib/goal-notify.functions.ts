import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { VAPID_PUBLIC_KEY, VAPID_SUBJECT } from "@/lib/vapid";
import { sendWebPush } from "@/lib/webpush.server";

export const notifyGoalCompleted = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { goalId: string }) => input)
  .handler(async ({ data, context }) => {
    const { userId, supabase } = context;

    // Verify the goal belongs to caller and fetch title + days
    const { data: goal } = await supabase
      .from("user_goals")
      .select("id, title, target_days, created_at, completed_at")
      .eq("id", data.goalId)
      .maybeSingle();
    if (!goal) return { ok: false, reason: "not_found" as const };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: subs } = await supabaseAdmin
      .from("push_subscriptions")
      .select("endpoint, p256dh, auth")
      .eq("user_id", userId)
      .eq("goal_reminders_enabled", true);

    if (!subs || subs.length === 0) return { ok: true, sent: 0 };

    const webpush = (await import("web-push")).default;
    const publicKey = process.env.VAPID_PUBLIC_KEY || VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY!;
    const subject = process.env.VAPID_SUBJECT || VAPID_SUBJECT;
    if (!publicKey || !privateKey) return { ok: false, reason: "vapid_missing" as const };
    webpush.setVapidDetails(subject, publicKey, privateKey);

    const created = new Date(goal.created_at).getTime();
    const elapsedDays = Math.max(
      1,
      Math.ceil((Date.now() - created) / 86400000),
    );
    const title = "🎉 Goal completed — congrats!";
    const body = `"${goal.title}" — done in ${elapsedDays}/${goal.target_days} day${elapsedDays === 1 ? "" : "s"}. Set the next one.`;
    const payload = JSON.stringify({ title, body, url: "/goals" });

    let sent = 0;
    for (const s of subs) {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload,
        );
        sent++;
      } catch (err: any) {
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          await supabaseAdmin.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
        }
      }
    }
    return { ok: true, sent };
  });
