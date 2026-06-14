import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Dev/test "subscribe" — flips the user's subscription_tier to 'pro'.
 * A DB trigger blocks users from changing subscription_tier directly,
 * so we go through the service-role client server-side.
 *
 * Replace this with a real payment-provider webhook once billing is wired up.
 */
export const grantProSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { completeOnboarding?: boolean }) => input ?? {})
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const patch: { subscription_tier: "pro"; onboarding_completed?: boolean } = {
      subscription_tier: "pro",
    };
    if (data.completeOnboarding) patch.onboarding_completed = true;
    const { error } = await supabaseAdmin
      .from("profiles")
      .update(patch)
      .eq("id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
