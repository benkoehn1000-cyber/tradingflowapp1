/**
 * Apple In-App Purchases via RevenueCat.
 *
 * Subscriptions for a digital product MUST be sold through Apple IAP inside the
 * iOS app (App Store Review 3.1.1) — Stripe/Apple Pay is not allowed there.
 *
 * This module only does something inside the native Capacitor shell. In the
 * browser preview `isIapAvailable()` returns false and the UI shows a hint.
 *
 * Setup checklist (outside the code):
 *  1. App Store Connect → Subscriptions group "Trading Flow Pro" with
 *     products `PRODUCT_IDS.monthly` and `PRODUCT_IDS.yearly`.
 *  2. RevenueCat → iOS app, entitlement `pro`, offering `default` containing
 *     both packages. Copy the public Apple SDK key into
 *     `VITE_REVENUECAT_IOS_KEY`.
 *  3. RevenueCat → Integrations → Webhooks → POST to
 *     https://<your-domain>/api/public/hooks/revenuecat
 *     with Authorization header = REVENUECAT_WEBHOOK_SECRET.
 */

export const ENTITLEMENT_ID = "pro";

export const PRODUCT_IDS = {
  monthly: "tf_pro_monthly",
  yearly: "tf_pro_yearly",
} as const;

export type IapPlan = keyof typeof PRODUCT_IDS;

const RC_API_KEY = (import.meta.env["VITE_REVENUECAT_IOS_KEY"] as string | undefined) ?? "";

function nativeAvailable() {
  if (typeof window === "undefined") return false;
  const w = window as any;
  return !!w.Capacitor?.isNativePlatform?.();
}

/** True when purchases can actually run (native shell + configured key). */
export function isIapAvailable() {
  return nativeAvailable() && !!RC_API_KEY;
}

let configuredFor: string | null = null;

async function plugin() {
  const mod = await import("@revenuecat/purchases-capacitor");
  return mod.Purchases;
}

/** Configure the SDK and tie the RevenueCat user to the app user id. */
export async function initIap(appUserId: string) {
  if (!isIapAvailable()) return false;
  if (configuredFor === appUserId) return true;
  const Purchases = await plugin();
  if (configuredFor === null) {
    await Purchases.configure({ apiKey: RC_API_KEY, appUserID: appUserId });
  } else {
    await Purchases.logIn({ appUserID: appUserId });
  }
  configuredFor = appUserId;
  return true;
}

export type IapPrices = Record<IapPlan, string | null>;

/** Localized App Store prices, e.g. { monthly: "9,99 €", yearly: "99,99 €" }. */
export async function getIapPrices(): Promise<IapPrices> {
  const empty: IapPrices = { monthly: null, yearly: null };
  if (!isIapAvailable()) return empty;
  try {
    const Purchases = await plugin();
    const { current } = (await Purchases.getOfferings()) as any;
    if (!current) return empty;
    const out = { ...empty };
    for (const pkg of current.availablePackages ?? []) {
      const id = pkg?.product?.identifier;
      if (id === PRODUCT_IDS.monthly) out.monthly = pkg.product.priceString;
      if (id === PRODUCT_IDS.yearly) out.yearly = pkg.product.priceString;
    }
    return out;
  } catch {
    return empty;
  }
}

async function packageFor(plan: IapPlan) {
  const Purchases = await plugin();
  const { current } = (await Purchases.getOfferings()) as any;
  const pkg = (current?.availablePackages ?? []).find(
    (p: any) => p?.product?.identifier === PRODUCT_IDS[plan],
  );
  if (!pkg) throw new Error("Subscription is not available right now.");
  return pkg;
}

function hasPro(customerInfo: any) {
  return !!customerInfo?.entitlements?.active?.[ENTITLEMENT_ID];
}

export type IapResult = { ok: boolean; cancelled?: boolean; error?: string };

/** Opens the native Apple subscribe sheet (Face ID / Touch ID confirmation). */
export async function purchasePlan(plan: IapPlan): Promise<IapResult> {
  if (!isIapAvailable()) {
    return { ok: false, error: "Apple subscriptions are only available in the iOS app." };
  }
  try {
    const Purchases = await plugin();
    const aPackage = await packageFor(plan);
    const { customerInfo } = (await Purchases.purchasePackage({ aPackage })) as any;
    if (hasPro(customerInfo)) return { ok: true };
    return { ok: false, error: "Purchase could not be verified." };
  } catch (e: any) {
    if (e?.code === "1" || e?.userCancelled || /cancel/i.test(e?.message ?? "")) {
      return { ok: false, cancelled: true };
    }
    return { ok: false, error: e?.message ?? "Purchase failed." };
  }
}

/** "Restore purchases" — required by Apple for subscription apps. */
export async function restorePurchases(): Promise<IapResult> {
  if (!isIapAvailable()) {
    return { ok: false, error: "Apple subscriptions are only available in the iOS app." };
  }
  try {
    const Purchases = await plugin();
    const customerInfo = (await Purchases.restorePurchases()) as any;
    const info = customerInfo?.customerInfo ?? customerInfo;
    if (hasPro(info)) return { ok: true };
    return { ok: false, error: "No active subscription found." };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? "Restore failed." };
  }
}
