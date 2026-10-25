// ============= Full file contents =============
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import {
  isSnapshotPro,
  readAccessSnapshot,
  readPersistedUserId,
  writeAccessSnapshot,
} from "@/lib/subscription-cache";

export const DAILY_TRADE_LIMIT_FREE = 1;
export const ACCOUNT_LIMIT_FREE = 1;
export const ACCOUNT_LIMIT_PRO = 5;

type SubInfo = {
  tier: "free" | "pro";
  tradesToday: number;
  plan: string | null;
  expiresAt: string | null;
  /** False when the provider could not be reached, so nothing may be trusted. */
  verified: boolean;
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

async function fetchSubscriptionInfo(userId: string): Promise<SubInfo> {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  // Both checks run at once so counting today's trades never delays the
  // provider verification that decides what the first screen shows.
  const tradesToday = supabase
    .from("trades")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("traded_at", start.toISOString())
    .then(({ count }) => count ?? 0);
  // Require the same provider verification on reload, including the browser.
  const { syncRevenueCatSubscription } = await import("@/lib/revenuecat.functions");
  let state;
  try {
    state = await syncRevenueCatSubscription();
  } catch {
    return {
      tier: "free",
      tradesToday: await tradesToday,
      plan: null,
      expiresAt: null,
      verified: false,
    };
  }
  const info: SubInfo = {
    tier: state.active ? "pro" : "free",
    tradesToday: await tradesToday,
    plan: state.plan ?? null,
    expiresAt: state.expiresAt ?? null,
    verified: true,
  };
  writeAccessSnapshot({
    userId,
    tier: info.tier,
    plan: info.plan,
    expiresAt: info.expiresAt,
    at: Date.now(),
  });
  return info;
}

export function subscriptionQueryOptions(userId: string) {
  return {
    queryKey: ["subscription", userId],
    queryFn: () => fetchSubscriptionInfo(userId),
    staleTime: 60_000,
  };
}

/**
 * Kick the provider check off while the launch redirect is still running, so
 * the answer is already in the cache by the time the app screen is painted.
 */
export function prefetchSubscription(qc: QueryClient, userId: string) {
  void qc.fetchQuery(subscriptionQueryOptions(userId)).catch(() => {});
}

export function useSubscription() {
  const qc = useQueryClient();
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id;
  const { data, isPending } = useQuery({
    queryKey: ["subscription", userId ?? null],
    queryFn: () => fetchSubscriptionInfo(userId as string),
    enabled: !authLoading && !!userId,
    staleTime: 60_000,
  });

  // The last verified decision lets the layout choose content or the purchase
  // screen immediately, instead of showing a waiting screen on every launch.
  const snapshotUserId = useMemo(() => userId ?? readPersistedUserId(), [userId]);
  const snapshot = useMemo(() => readAccessSnapshot(snapshotUserId), [snapshotUserId]);
  const hasSnapshot = !!snapshot;

  const rawTier = data?.tier ?? (isSnapshotPro(snapshot) ? "pro" : "free");
  const plan = data?.plan ?? snapshot?.plan ?? null;
  const expiresAt = data?.expiresAt ?? snapshot?.expiresAt ?? null;
  const tradesToday = data?.tradesToday ?? 0;
  const expired = !!expiresAt && new Date(expiresAt).getTime() <= Date.now();
  const tier: "free" | "pro" = rawTier === "pro" && !expired ? "pro" : "free";
  const isPro = tier === "pro";

  return {
    isPro,
    tier,
    plan,
    expiresAt,
    expired,
    tradesToday,
    dailyTradeLimit: isPro ? Infinity : DAILY_TRADE_LIMIT_FREE,
    accountLimit: isPro ? ACCOUNT_LIMIT_PRO : ACCOUNT_LIMIT_FREE,
    canAddTrade: isPro || tradesToday < DAILY_TRADE_LIMIT_FREE,
    // A cached decision already answers the question, so the layout never waits.
    loading: hasSnapshot ? false : authLoading || isPending,
    refresh: () => qc.invalidateQueries({ queryKey: ["subscription"] }),
  };
}
