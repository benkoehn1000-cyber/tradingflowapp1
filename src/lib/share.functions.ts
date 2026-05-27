import { createServerFn } from "@tanstack/react-start";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type PublicSharedTrade = {
  id: string;
  asset: string | null;
  direction: "long" | "short" | null;
  pnl: number | null;
  traded_at: string;
  image_url: string | null;
};

export const getSharedTrade = createServerFn({ method: "GET" })
  .inputValidator((input: { tradeId: string }) => {
    if (!input?.tradeId || typeof input.tradeId !== "string" || input.tradeId.length > 64) {
      throw new Error("Invalid trade id");
    }
    return input;
  })
  .handler(async ({ data }): Promise<PublicSharedTrade | null> => {
    const { data: trade, error } = await supabaseAdmin
      .from("trades")
      .select("id, asset, direction, pnl, traded_at, image_url")
      .eq("id", data.tradeId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (trade as PublicSharedTrade | null) ?? null;
  });
