import type { IapResult } from "./iap";
import { syncRevenueCatSubscription } from "./revenuecat.functions";

type CenterEvent = { event: string; errorMessage?: string };
type PurchaseWindow = Window & {
  onRevenueCatPurchase?: () => void;
  onRevenueCatCenter?: (event: CenterEvent) => void;
};

export function isDespiaIos() {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  const ua = navigator.userAgent.toLowerCase();
  return ua.includes("despia") && (ua.includes("iphone") || ua.includes("ipad"));
}

async function verifiedResult(): Promise<IapResult> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const state = await syncRevenueCatSubscription();
    if (state.active) return { ok: true };
    if (attempt < 3) await new Promise((resolve) => window.setTimeout(resolve, 1500));
  }
  return { ok: false, error: "No active subscription has been confirmed. If you completed a purchase, try Restore purchases shortly." };
}

/** Despia callbacks signal a transaction, never permission to unlock the app. */
async function runNativeFlow(command: string, restore: boolean): Promise<IapResult> {
  const { default: despia } = await import("despia-native");
  const target = window as PurchaseWindow;
  return new Promise((resolve) => {
    const previousPurchase = target.onRevenueCatPurchase;
    const previousCenter = target.onRevenueCatCenter;
    let settled = false;
    let checking = false;
    const finish = (result: IapResult) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (target.onRevenueCatPurchase === onPurchase) target.onRevenueCatPurchase = previousPurchase;
      if (target.onRevenueCatCenter === onCenter) target.onRevenueCatCenter = previousCenter;
      resolve(result);
    };
    const check = async () => {
      if (settled || checking) return;
      checking = true;
      try {
        if (restore) await despia("getpurchasehistory://", ["restoredData"]);
        finish(await verifiedResult());
      } catch (error) {
        finish({ ok: false, error: error instanceof Error ? error.message : "Could not verify your Apple subscription. Please try Restore purchases." });
      }
    };
    const onPurchase = () => { void check(); };
    const onCenter = (event: CenterEvent) => {
      if (event.event === "restoreFailed") {
        finish({ ok: false, error: event.errorMessage ?? "Apple could not restore your purchases." });
      } else if (event.event === "restoreCompleted" || event.event === "dismissed") {
        void check();
      }
    };
    // Despia documents no direct-purchase cancellation/error callback. Do not
    // invent one, leave the button stuck, or treat missing callbacks as success.
    const timer = window.setTimeout(() => finish({
      ok: false,
      error: "Apple purchase was not confirmed. If no Apple payment sheet appeared, enable RevenueCat in Despia and install a rebuilt TestFlight app. If you paid, try Restore purchases.",
    }), 90_000);
    target.onRevenueCatPurchase = onPurchase;
    if (restore) target.onRevenueCatCenter = onCenter;
    void despia(command).catch((error: unknown) => finish({
      ok: false, error: error instanceof Error ? error.message : "Could not open Apple purchases.",
    }));
  });
}

export function purchaseDespiaProduct(userId: string, productId: string) {
  return runNativeFlow(`revenuecat://purchase?external_id=${encodeURIComponent(userId)}&product=${encodeURIComponent(productId)}`, false);
}

export function restoreDespiaPurchases(userId: string) {
  // Customer Center carries the signed-in identity, unlike the history scheme.
  return runNativeFlow(`revenuecat://center?external_id=${encodeURIComponent(userId)}`, true);
}