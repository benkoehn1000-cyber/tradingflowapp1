import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { subscribedTradeAccess } from "@/lib/subscription-access";
import { useAuth } from "@/hooks/use-auth";
import {
  isSnapshotPro,
  readAccessSnapshot,
  readPersistedUserId,
  writeAccessSnapshot,
} from "@/lib/subscription-cache";
import { withTimeout } from "@/lib/with-timeout";

export const ACCOUNT_LIMIT_FREE = 1;
export const ACCOUNT_LIMIT_PRO = 5;

/**
 * A provider check that never answers must not hold the whole app blank, so the
 * wait is bounded and the outcome is reported as "unreachable" instead.
 */
export const PROVIDER_CHECK_TIMEOUT_MS = 15_000;

type SubInfo = {
  tier: "free" | "pro";
  plan: string | null;
  expiresAt: string | null;
  /** False when the provider could not be reached, so nothing may be trusted. */
  verified: boolean;
  /** True when the check timed out or failed instead of answering. */
  unreachable: boolean;
};

function unreachableInfo(): SubInfo {
  return {
    tier: "free",
    plan: null,
    expiresAt: null,
    verified: false,
    unreachable: true,
  };
}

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
  // Require the same provider verification on reload, including the browser.
  const { syncRevenueCatSubscription } = await import("@/lib/revenuecat.functions");
  let state;
  try {
    state = await withTimeout(syncRevenueCatSubscription(), PROVIDER_CHECK_TIMEOUT_MS);
  } catch {
    // No answer at all: the layout must say so instead of showing a purchase
    // screen or leaving the screen empty.
    return unreachableInfo();
  }
  const info: SubInfo = {
    tier: state.active ? "pro" : "free",
    plan: state.plan ?? null,
    expiresAt: state.expiresAt ?? null,
    verified: true,
    unreachable: false,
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
  const expired = !!expiresAt && new Date(expiresAt).getTime() <= Date.now();
  const tier: "free" | "pro" = rawTier === "pro" && !expired ? "pro" : "free";
  const isPro = tier === "pro";

  return {
    isPro,
    tier,
    plan,
    expiresAt,
    expired,
    accountLimit: isPro ? ACCOUNT_LIMIT_PRO : ACCOUNT_LIMIT_FREE,
    ...subscribedTradeAccess(isPro),
    // A cached decision already answers the question, so the layout never waits.
    loading: hasSnapshot ? false : authLoading || isPending,
    // Only an account with no cached decision can be left without an answer.
    unavailable: !hasSnapshot && data?.unreachable === true,
    refresh: () => qc.invalidateQueries({ queryKey: ["subscription"] }),
  };
}
