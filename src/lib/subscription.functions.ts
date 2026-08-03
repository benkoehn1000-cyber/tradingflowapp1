import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Server-side grant of a Pro subscription.
 *
 * SECURITY: This must NEVER trust the client. It is disabled until a real
 * payment provider (Stripe / Apple IAP / RevenueCat) is wired up and this
 * handler verifies a receipt/webhook before granting access.
 *
 * The paywall UI is currently disabled (PAYWALL_ENABLED flag). If you need
 * to grant Pro manually for testing, set the server env var
 * ALLOW_DEV_PRO_GRANT=1. Never enable this in production.
 */
export const grantProSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { completeOnboarding?: boolean; plan?: "monthly" | "yearly" }) => input ?? {})
  .handler(async ({ data, context }) => {
    if (process.env.ALLOW_DEV_PRO_GRANT !== "1") {
      throw new Error("Pro subscriptions require a verified payment. This endpoint is disabled.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const plan = data.plan === "monthly" ? "monthly" : "yearly";
    const days = plan === "monthly" ? 30 : 365;
    const expires = new Date(Date.now() + days * 86_400_000).toISOString();
    const patch: Record<string, unknown> = {
      subscription_tier: "pro",
      subscription_plan: plan,
      subscription_expires_at: expires,
    };
    if (data.completeOnboarding) patch.onboarding_completed = true;
    const { error } = await (supabaseAdmin as any)
      .from("profiles")
      .update(patch)
      .eq("id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true, plan, expiresAt: expires };
  });


export const checkCreatorCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { code: string }) => input)
  .handler(async ({ data, context }) => {
    const code = (data.code ?? "").trim();
    if (!code) return { valid: false };
    const { data: valid, error } = await context.supabase.rpc("creator_code_valid", {
      _code: code,
    });
    if (error) throw new Error(error.message);
    return { valid: !!valid };
  });

export const saveCreatorCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { code: string }) => input)
  .handler(async ({ data, context }) => {
    const code = (data.code ?? "").trim();
    if (!code) return { ok: false };
    const { data: ok, error } = await context.supabase.rpc("apply_creator_code", { _code: code });
    if (error) throw new Error(error.message);
    return { ok: !!ok };
  });
