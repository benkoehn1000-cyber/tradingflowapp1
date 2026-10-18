/** Keep the gate independent of navigation and dismissible purchase dialogs. */
export const PAYWALL_ENABLED = true;

export function requiresSubscription(isOnboarding: boolean, isPro: boolean) {
  return PAYWALL_ENABLED && !isOnboarding && !isPro;
}