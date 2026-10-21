import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export const DAILY_TRADE_LIMIT_FREE = 1;
export const ACCOUNT_LIMIT_FREE = 1;
export const ACCOUNT_LIMIT_PRO = 5;

type SubInfo = {
  tier: "free" | "pro";
  tradesToday: number;
  plan: string | null;
  expiresAt: string | null;
};


// tiny global event bus to open the paywall from anywhere
type Reason = "trades" | "accounts" | "generic";
const listeners = new Set<(r: Reason) => void>();
export function openPaywall(reason: Reason = "generic") {
  listeners.forEach((l) => l(reason));
}
export function subscribePaywall(cb: (r: Reason) => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function useSubscription() {
  const qc = useQueryClient();
  const { user, loading: authLoading } = useAuth();
  const { data, isPending } = useQuery({
    queryKey: ["subscription", user?.id],
    enabled: !authLoading && !!user,
    queryFn: async (): Promise<SubInfo> => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return { tier: "free", tradesToday: 0, plan: null, expiresAt: null };
      // Require the same provider verification on reload, including the browser.
      const { syncRevenueCatSubscription } = await import("@/lib/revenuecat.functions");
      let state;
      try {
        state = await syncRevenueCatSubscription();
      } catch {
        return { tier: "free", tradesToday: 0, plan: null, expiresAt: null };
      }
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const { count } = await supabase
        .from("trades")
        .select("id", { count: "exact", head: true })
        .eq("user_id", u.user.id)
        .gte("traded_at", start.toISOString());
      return { tier: state.active ? "pro" : "free", tradesToday: count ?? 0,
        plan: state.plan, expiresAt: state.expiresAt };
    },
    staleTime: 60_000,
  });

  const rawTier = data?.tier ?? "free";
  const tradesToday = data?.tradesToday ?? 0;
  const expiresAt = data?.expiresAt ?? null;
  const expired = !!expiresAt && new Date(expiresAt).getTime() <= Date.now();
  const tier: "free" | "pro" = rawTier === "pro" && !expired ? "pro" : "free";
  const isPro = tier === "pro";

  return {
    isPro,
    tier,
    plan: data?.plan ?? null,
    expiresAt,
    expired,
    tradesToday,
    dailyTradeLimit: isPro ? Infinity : DAILY_TRADE_LIMIT_FREE,
    accountLimit: isPro ? ACCOUNT_LIMIT_PRO : ACCOUNT_LIMIT_FREE,
    canAddTrade: isPro || tradesToday < DAILY_TRADE_LIMIT_FREE,
    loading: authLoading || isPending,
    refresh: () => qc.invalidateQueries({ queryKey: ["subscription"] }),
  };
}

