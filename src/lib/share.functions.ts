import { createServerFn } from "@tanstack/react-start";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type PublicSharedTrade = {
  id: string;
  asset: string | null;
  direction: "long" | "short" | null;
  pnl: number | null;
  rr: number | null;
  strategy: string | null;
  entry: number | null;
  stop_loss: number | null;
  take_profit: number | null;
  traded_at: string;
  image_url: string | null;
  shared_by: string | null;
  currency: string | null;
  outcome: "win" | "loss" | "breakeven" | null;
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
      .select(
        "id, asset, direction, pnl, rr, strategy, entry, stop_loss, take_profit, take_profits, outcome, traded_at, image_url, user_id, account_id",
      )
      .eq("id", data.tradeId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!trade) return null;

    let currency: string | null = null;
    const accountId = (trade as { account_id?: string | null }).account_id ?? null;
    if (accountId) {
      const { data: account } = await supabaseAdmin
        .from("accounts")
        .select("currency")
        .eq("id", accountId)
        .maybeSingle();
      currency = (account as { currency?: string | null } | null)?.currency ?? null;
    }

    let sharedBy: string | null = null;
    const userId = (trade as { user_id?: string | null }).user_id ?? null;
    if (userId) {
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("username, display_name")
        .eq("id", userId)
        .maybeSingle();
      sharedBy = profile?.username || profile?.display_name || null;
    }

    return {
      id: (trade as { id: string }).id,
      asset: (trade as { asset: string | null }).asset,
      direction: (trade as { direction: "long" | "short" | null }).direction,
      pnl: (trade as { pnl: number | null }).pnl,
      rr: (trade as { rr: number | null }).rr,
      strategy: (trade as { strategy: string | null }).strategy,
      entry: (trade as { entry: number | null }).entry,
      stop_loss: (trade as { stop_loss: number | null }).stop_loss,
      take_profit:
        (trade as { take_profits?: number[] | null }).take_profits?.[0] ??
        (trade as { take_profit: number | null }).take_profit,
      traded_at: (trade as { traded_at: string }).traded_at,
      image_url: (trade as { image_url: string | null }).image_url,
      shared_by: sharedBy,
      currency,
      outcome: (trade as { outcome: "win" | "loss" | "breakeven" | null }).outcome ?? null,
    };
  });
