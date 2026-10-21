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

async function readStoredState(userId: string) {
  // Only server-side verification writes these fields, so they are a safe
  // instant answer while the live provider check runs.
  const { data } = await supabase
    .from("profiles")
    .select("subscription_tier, subscription_plan, subscription_expires_at")
    .eq("id", userId)
    .maybeSingle();
  const exp = data?.subscription_expires_at ?? null;
  const active =
    data?.subscription_tier === "pro" && (!exp || new Date(exp).getTime() > Date.now());
  return { active, plan: data?.subscription_plan ?? null, expiresAt: exp };
}

export function useSubscription() {
  const qc = useQueryClient();
  const { data: stored } = useQuery({
    queryKey: ["subscription", "stored"],
    queryFn: async () => {
      const { data: s } = await supabase.auth.getSession();
      const id = s.session?.user.id;
      return id ? readStoredState(id) : { active: false, plan: null, expiresAt: null };
    },
    staleTime: 60_000,
  });
  const { data, isLoading } = useQuery({
    queryKey: ["subscription", "me"],
    queryFn: async (): Promise<SubInfo> => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return { tier: "free", tradesToday: 0, plan: null, expiresAt: null };
      const { syncRevenueCatSubscription } = await import("@/lib/revenuecat.functions");
      let state: { active: boolean; plan: string | null; expiresAt: string | null };
      try {
        state = await syncRevenueCatSubscription();
      } catch {
        state = await readStoredState(u.user.id);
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

  const rawTier = data?.tier ?? (stored?.active ? "pro" : "free");
  const tradesToday = data?.tradesToday ?? 0;
  const expiresAt = data ? data.expiresAt : (stored?.expiresAt ?? null);
  const expired = !!expiresAt && new Date(expiresAt).getTime() <= Date.now();
  const tier: "free" | "pro" = rawTier === "pro" && !expired ? "pro" : "free";
  const isPro = tier === "pro";

  return {
    isPro,
    tier,
    plan: data?.plan ?? stored?.plan ?? null,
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

