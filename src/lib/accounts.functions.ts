import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Server-side grant of additional account slots after a successful purchase.
 *
 * IMPORTANT: This currently always grants — once a real payment provider
 * (Stripe / Apple IAP / RevenueCat) is wired up, this handler MUST verify
 * the receipt before updating `account_limit`. RLS on `profiles` blocks
 * clients from updating `account_limit` directly, so this server function
 * (running with the admin client) is the only path to grant slots.
 */
export const unlockAccountSlots = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("profiles")
      .update({ account_limit: 20 })
      .eq("id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true, account_limit: 20 };
  });
