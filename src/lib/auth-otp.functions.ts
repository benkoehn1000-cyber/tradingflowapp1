import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const resolveAuthOtpCodeInput = z.object({
  email: z.string().email().max(320),
  token: z.string().regex(/^\d{6}$/),
});

export const resolveAuthOtpCode = createServerFn({ method: "POST" })
  .inputValidator((input) => resolveAuthOtpCodeInput.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = new Date().toISOString();
    const email = data.email.trim().toLowerCase();

    const db = supabaseAdmin as any;

    await db.from("auth_otp_aliases").delete().lt("expires_at", now);

    const { data: alias, error } = await db
      .from("auth_otp_aliases")
      .select("id, provider_token")
      .eq("recipient_email", email)
      .eq("alias_token", data.token)
      .is("consumed_at", null)
      .gt("expires_at", now)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw new Error("Code konnte nicht geprüft werden");

    if (alias?.id) {
      await db
        .from("auth_otp_aliases")
        .update({ consumed_at: now })
        .eq("id", alias.id);
    }

    return { token: alias?.provider_token ?? data.token };
  });