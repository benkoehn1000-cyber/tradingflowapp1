/** Keep the gate independent of navigation and dismissible purchase dialogs. */
export const PAYWALL_ENABLED = true;

/** Subscription access, not trade counts, decides whether a trade can be added. */
export function subscribedTradeAccess(isPro: boolean) {
  return { canAddTrade: isPro, dailyTradeLimit: isPro ? Infinity : 0 };
}

export function requiresSubscription(isOnboarding: boolean, isPro: boolean) {
  return PAYWALL_ENABLED && !isOnboarding && !isPro;
}

/** Unknown access must neither flash a purchase screen nor expose protected content. */
export function subscriptionView(
  isOnboarding: boolean,
  isPro: boolean,
  checking: boolean,
  /** True when the provider could not be reached, so nothing was proven. */
  unreachable = false,
) {
  if (isOnboarding) return "content";
  if (checking) return "checking";
  // An unanswered check proves neither "paid" nor "unpaid": show neither the
  // app nor the purchase screen, and never a blank page.
  if (unreachable) return "unavailable";
  return requiresSubscription(false, isPro) ? "paywall" : "content";
}

const STORE_PLANS = new Set(["monthly", "yearly"]);

/** Pro access granted by an admin (not an App Store plan) that has not expired. */
export function isManualGrantActive(
  tier: string | null | undefined,
  plan: string | null | undefined,
  expiresAt: string | null | undefined,
  now = Date.now(),
) {
  if (tier !== "pro") return false;
  if (plan && STORE_PLANS.has(plan)) return false;
  return !expiresAt || new Date(expiresAt).getTime() > now;
}
