import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Server-side grant of additional account slots after a successful purchase.
 *
 * SECURITY: Disabled until a real payment provider is integrated. This
 * handler must verify a receipt/webhook before increasing `account_limit`.
 * For manual/dev grants set the server env var ALLOW_DEV_SLOT_GRANT=1.
 */
export const unlockAccountSlots = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (process.env.ALLOW_DEV_SLOT_GRANT !== "1") {
      throw new Error(
        "Additional account slots require a verified payment. This endpoint is disabled.",
      );
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("profiles")
      .update({ account_limit: 20 })
      .eq("id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true, account_limit: 20 };
  });
