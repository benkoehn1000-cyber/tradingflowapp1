import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Current equity of the active account = starting balance + all realized P&L.
 * Pass `excludeTradeId` to leave one trade out (used when editing that trade,
 * so the entered balance can be compared against the balance *before* it).
 */
export function useAccountEquity(excludeTradeId?: string) {
  const [equity, setEquity] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return;
      const { data: prof } = await supabase
        .from("profiles")
        .select("active_account_id")
        .eq("id", u.user.id)
        .maybeSingle();
      let acc = prof?.active_account_id
        ? (
            await supabase
              .from("accounts")
              .select("id,starting_balance")
              .eq("id", prof.active_account_id)
              .maybeSingle()
          ).data
        : null;
      if (!acc) {
        acc = (
          await supabase
            .from("accounts")
            .select("id,starting_balance")
            .eq("user_id", u.user.id)
            .order("created_at", { ascending: true })
            .limit(1)
            .maybeSingle()
        ).data;
      }
      if (!acc) return;
      const { data: trades } = await supabase
        .from("trades")
        .select("id,pnl")
        .eq("user_id", u.user.id)
        .eq("account_id", acc.id);
      const sum = (trades ?? [])
        .filter((t) => t.id !== excludeTradeId)
        .reduce((s, t) => s + (Number(t.pnl) || 0), 0);
      if (!cancelled) setEquity(Number(acc.starting_balance) + sum);
    })();
    return () => {
      cancelled = true;
    };
  }, [excludeTradeId]);

  return equity;
}
