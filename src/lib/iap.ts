import type { CustomerInfo, PurchasesPackage } from "@revenuecat/purchases-capacitor";
import { getRevenueCatConfiguration, syncRevenueCatSubscription } from "./revenuecat.functions";
import { isDespiaIos, purchaseDespiaProduct, restoreDespiaPurchases } from "./despia-iap";

export type IapPlan = "monthly" | "yearly";
export type IapPrices = Record<IapPlan, string | null>;
export type IapResult = { ok: boolean; cancelled?: boolean; error?: string };
let configuredFor: string | null = null;
let entitlementId = "";
let initialization: Promise<boolean> | null = null;
let despiaProducts: Record<IapPlan, string> = { monthly: "", yearly: "" };

/** Native iOS purchases only: Despia and Capacitor use different bridges. */
export function isIapAvailable() {
  if (typeof window === "undefined") return false;
  if (isDespiaIos()) return true;
  const capacitor = (window as Window & { Capacitor?: {
    isNativePlatform?: () => boolean; getPlatform?: () => string;
  } }).Capacitor;
  return !!capacitor?.isNativePlatform?.() && capacitor.getPlatform?.() === "ios";
}

async function plugin() {
  return (await import("@revenuecat/purchases-capacitor")).Purchases;
}

export async function initIap(appUserId: string): Promise<boolean> {
  if (!isIapAvailable()) return false;
  if (initialization) await initialization;
  if (configuredFor === appUserId) return true;
  const pending = (async () => {
    const config = await getRevenueCatConfiguration();
    if (!config.iosKey || !config.entitlementId) {
      throw new Error("Apple purchases need your RevenueCat iOS SDK key and entitlement identifier.");
    }
    if (isDespiaIos()) {
      // Despia configures its native SDK in the Editor, not through Capacitor.
      despiaProducts = { monthly: config.monthlyProduct, yearly: config.yearlyProduct };
      entitlementId = config.entitlementId;
      configuredFor = appUserId;
      return true;
    }
    const purchases = await plugin();
    if (configuredFor === null) {
      await purchases.configure({ apiKey: config.iosKey, appUserID: appUserId });
    } else {
      await purchases.logIn({ appUserID: appUserId });
    }
    configuredFor = appUserId;
    entitlementId = config.entitlementId;
    return true;
  })();
  initialization = pending;
  try { return await pending; }
  finally { if (initialization === pending) initialization = null; }
}

async function packages(): Promise<Record<IapPlan, PurchasesPackage | null>> {
  if (!configuredFor) throw new Error("Please sign in before loading Apple subscriptions.");
  const purchases = await plugin();
  const { current } = await purchases.getOfferings();
  if (!current) throw new Error("No current RevenueCat Offering is configured.");
  if (!current.monthly && !current.annual) {
    throw new Error(`RevenueCat's current Offering "${current.identifier}" has no monthly or annual packages. Mark the Offering containing your subscriptions as Current in RevenueCat.`);
  }
  return { monthly: current.monthly, yearly: current.annual };
}

export async function getIapPrices(): Promise<IapPrices> {
  if (!isIapAvailable()) return { monthly: null, yearly: null };
  // No offering/package/localized-price retrieval API is documented by Despia.
  if (isDespiaIos()) return { monthly: null, yearly: null };
  const available = await packages();
  return {
    monthly: available.monthly?.product.priceString ?? null,
    yearly: available.yearly?.product.priceString ?? null,
  };
}

function hasPro(info: CustomerInfo) {
  const entitlement = info.entitlements.active[entitlementId];
  return !!entitlement?.isActive && (entitlement.expirationDate === null ||
    Date.parse(entitlement.expirationDate) > Date.now());
}

async function verifiedResult(info: CustomerInfo): Promise<IapResult> {
  if (!hasPro(info)) return { ok: false, error: "No active subscription was found for the configured entitlement." };
  const state = await syncRevenueCatSubscription();
  return state.active ? { ok: true } : {
    ok: false, error: "Your purchase is not active yet. Please try Restore purchases shortly.",
  };
}

function purchaseError(error: unknown, fallback: string): IapResult {
  const value = error && typeof error === "object" ? error as {
    code?: string | number; userCancelled?: boolean; message?: string;
  } : {};
  if (String(value.code) === "1" || value.userCancelled === true) return { ok: false, cancelled: true };
  return { ok: false, error: value.message ?? fallback };
}

export async function purchasePlan(plan: IapPlan): Promise<IapResult> {
  if (!isIapAvailable()) return { ok: false, error: "Apple subscriptions are only available in the iOS app." };
  try {
    if (isDespiaIos()) {
      if (!configuredFor) throw new Error("Please sign in before buying Apple subscriptions.");
      const productId = despiaProducts[plan];
      if (!productId) throw new Error(`Your ${plan} Apple product identifier is not configured.`);
      return await purchaseDespiaProduct(configuredFor, productId);
    }
    const available = await packages();
    const aPackage = available[plan];
    if (!aPackage) throw new Error(`The current Offering has no ${plan} package.`);
    const purchases = await plugin();
    const { customerInfo } = await purchases.purchasePackage({ aPackage });
    return await verifiedResult(customerInfo);
  } catch (error) { return purchaseError(error, "Purchase failed. Please try again."); }
}

export async function restorePurchases(): Promise<IapResult> {
  if (!isIapAvailable()) return { ok: false, error: "Apple subscriptions are only available in the iOS app." };
  try {
    if (!configuredFor) throw new Error("Please sign in before restoring purchases.");
    if (isDespiaIos()) return await restoreDespiaPurchases(configuredFor);
    const purchases = await plugin();
    const { customerInfo } = await purchases.restorePurchases();
    return await verifiedResult(customerInfo);
  } catch (error) { return purchaseError(error, "Restore failed. Please try again."); }
}
