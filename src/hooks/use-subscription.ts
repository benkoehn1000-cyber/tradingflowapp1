import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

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
  const { data, isLoading } = useQuery({
    queryKey: ["subscription", "me"],
    queryFn: async (): Promise<SubInfo> => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return { tier: "free", tradesToday: 0, plan: null, expiresAt: null };
      // In the native app, refresh provider-verified access at startup and on refetch.
      const { isIapAvailable } = await import("@/lib/iap");
      if (isIapAvailable()) {
        const { syncRevenueCatSubscription } = await import("@/lib/revenuecat.functions");
        try {
          await syncRevenueCatSubscription();
        } catch {
          // Fail closed if the provider cannot confirm premium access.
          return { tier: "free", tradesToday: 0, plan: null, expiresAt: null };
        }
      }
      // Expires overdue subscriptions server-side and returns the fresh state
      const { data: synced } = await supabase.rpc("sync_my_subscription");
      const row = Array.isArray(synced) ? (synced[0] as any) : null;
      let tier = (row?.tier as "free" | "pro") ?? null;
      let plan = (row?.plan as string | null) ?? null;
      let expiresAt = (row?.expires_at as string | null) ?? null;
      if (tier === null) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("subscription_tier")
          .eq("id", u.user.id)
          .maybeSingle();
        tier = (profile?.subscription_tier as "free" | "pro") ?? "free";
      }
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const { count } = await supabase
        .from("trades")
        .select("id", { count: "exact", head: true })
        .eq("user_id", u.user.id)
        .gte("traded_at", start.toISOString());
      return { tier: tier ?? "free", tradesToday: count ?? 0, plan, expiresAt };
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
    loading: isLoading,
    refresh: () => qc.invalidateQueries({ queryKey: ["subscription"] }),
  };
}

