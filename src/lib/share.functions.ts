import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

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
    return z.object({ tradeId: z.uuid() }).parse(input);
  })
  .handler(async ({ data }): Promise<PublicSharedTrade | null> => {
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) throw new Error("Sharing is unavailable");
    const publicClient = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      } },
    });
    // This narrow RPC exposes only explicitly shared trades, never raw trade IDs.
    const { data: trade, error } = await publicClient.rpc("get_shared_trade", { _token: data.tradeId });
    if (error) throw new Error("Could not load shared trade");
    return trade as PublicSharedTrade | null;
  });

export const createTradeShare = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { tradeId: string }) => z.object({ tradeId: z.uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: token, error } = await context.supabase.rpc("create_trade_share", { _trade_id: data.tradeId });
    if (error || !token) throw new Error("Could not share this trade");
    return { token };
  });
