import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Server-side grant of a Pro subscription.
 *
 * SECURITY: This must NEVER trust the client. It is disabled until a real
 * payment provider (Stripe / Apple IAP / RevenueCat) is wired up and this
 * handler verifies a receipt/webhook before granting access.
 *
 * Manual grants must use the role-verified admin actions, never a dev flag.
 */
export const grantProSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { completeOnboarding?: boolean; plan?: "monthly" | "yearly" }) => input ?? {})
  .handler(async ({ data, context }) => {
    throw new Error("Pro subscriptions require a verified payment. This endpoint is disabled.");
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
