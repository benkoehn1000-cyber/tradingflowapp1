import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const eventSchema = z.object({ event: z.object({
  type: z.string().min(1),
  app_user_id: z.string().optional(),
  aliases: z.array(z.string()).optional(),
  transferred_from: z.array(z.string()).optional(),
  transferred_to: z.array(z.string()).optional(),
}) });
const uuid = z.string().uuid();

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export const Route = createFileRoute("/api/public/hooks/revenuecat")({
  server: { handlers: { POST: async ({ request }) => {
    const secret = process.env["REVENUECAT_WEBHOOK_SECRET"];
    if (!secret) return new Response("Not configured", { status: 503 });
    if (!timingSafeEqual(request.headers.get("authorization") ?? "", secret)) {
      return new Response("Unauthorized", { status: 401 });
    }
    let parsed;
    try { parsed = eventSchema.safeParse(await request.json()); }
    catch { return new Response("Bad request", { status: 400 }); }
    if (!parsed.success) return new Response("Bad request", { status: 400 });
    const { event } = parsed.data;
    if (event.type === "TEST") return Response.json({ ok: true });
    const userIds = [...new Set([
      event.app_user_id, ...(event.aliases ?? []),
      ...(event.transferred_from ?? []), ...(event.transferred_to ?? []),
    ].filter((id): id is string => !!id && uuid.safeParse(id).success))];
    if (!userIds.length) return Response.json({ ok: true, ignored: true });
    const apiKey = process.env["REVENUECAT_SECRET_API_KEY"];
    const entitlementId = process.env["REVENUECAT_ENTITLEMENT_ID"];
    if (!apiKey || !entitlementId) return new Response("Verification not configured", { status: 503 });
    try {
      const { readRevenueCatState } = await import("@/lib/revenuecat-state");
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      for (const userId of userIds) {
        const state = await readRevenueCatState({ apiKey, entitlementId, userId,
          monthlyProduct: process.env["REVENUECAT_MONTHLY_PRODUCT_ID"],
          yearlyProduct: process.env["REVENUECAT_YEARLY_PRODUCT_ID"],
        });
        const { error } = await supabaseAdmin.from("profiles").update({
          subscription_tier: state.active ? "pro" : "free",
          subscription_plan: state.plan,
          subscription_expires_at: state.expiresAt,
        }).eq("id", userId);
        if (error) return new Response("Update failed", { status: 500 });
      }
      return Response.json({ ok: true });
    } catch { return new Response("Verification failed", { status: 502 }); }
  } } },
});
