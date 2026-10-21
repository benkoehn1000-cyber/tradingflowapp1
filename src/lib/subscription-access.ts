/** Keep the gate independent of navigation and dismissible purchase dialogs. */
export const PAYWALL_ENABLED = true;

export function requiresSubscription(isOnboarding: boolean, isPro: boolean) {
  return PAYWALL_ENABLED && !isOnboarding && !isPro;
}

/** Unknown access must neither flash a purchase screen nor expose protected content. */
export function subscriptionView(isOnboarding: boolean, isPro: boolean, checking: boolean) {
  if (isOnboarding) return "content";
  if (checking) return "checking";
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
