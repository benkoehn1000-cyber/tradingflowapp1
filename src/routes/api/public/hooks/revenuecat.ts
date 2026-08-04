import { createFileRoute } from "@tanstack/react-router";

/**
 * RevenueCat webhook — the ONLY place where Pro access is granted.
 *
 * Configure in RevenueCat → Integrations → Webhooks:
 *   URL:            https://<your-domain>/api/public/hooks/revenuecat
 *   Authorization:  the value stored in REVENUECAT_WEBHOOK_SECRET
 *
 * The RevenueCat app user id must be the Supabase user id (see initIap()).
 */

const GRANT_EVENTS = new Set([
  "INITIAL_PURCHASE",
  "RENEWAL",
  "PRODUCT_CHANGE",
  "UNCANCELLATION",
  "NON_RENEWING_PURCHASE",
  "SUBSCRIPTION_EXTENDED",
]);

const REVOKE_EVENTS = new Set(["EXPIRATION", "REFUND"]);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export const Route = createFileRoute("/api/public/hooks/revenuecat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["REVENUECAT_WEBHOOK_SECRET"];
        if (!secret) return new Response("Not configured", { status: 503 });

        const auth = request.headers.get("authorization") ?? "";
        if (!timingSafeEqual(auth, secret)) {
          return new Response("Unauthorized", { status: 401 });
        }

        let body: any;
        try {
          body = await request.json();
        } catch {
          return new Response("Bad request", { status: 400 });
        }

        const event = body?.event;
        const type: string = event?.type ?? "";
        const userId: string = event?.app_user_id ?? "";
        if (!UUID_RE.test(userId)) {
          // Anonymous RevenueCat ids are ignored — nothing to map to.
          return Response.json({ ok: true, ignored: true });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        if (GRANT_EVENTS.has(type)) {
          const productId: string = event?.product_id ?? "";
          const plan = /year|annual/i.test(productId) ? "yearly" : "monthly";
          const expiresMs = Number(event?.expiration_at_ms ?? 0);
          const expires = expiresMs
            ? new Date(expiresMs).toISOString()
            : new Date(Date.now() + (plan === "yearly" ? 365 : 30) * 86_400_000).toISOString();

          const { error } = await (supabaseAdmin as any)
            .from("profiles")
            .update({
              subscription_tier: "pro",
              subscription_plan: plan,
              subscription_expires_at: expires,
            })
            .eq("id", userId);
          if (error) return new Response("Update failed", { status: 500 });
          return Response.json({ ok: true, granted: plan });
        }

        if (REVOKE_EVENTS.has(type)) {
          const { error } = await (supabaseAdmin as any)
            .from("profiles")
            .update({ subscription_tier: "free", subscription_expires_at: new Date().toISOString() })
            .eq("id", userId);
          if (error) return new Response("Update failed", { status: 500 });
          return Response.json({ ok: true, revoked: true });
        }

        return Response.json({ ok: true, ignored: type });
      },
    },
  },
});
