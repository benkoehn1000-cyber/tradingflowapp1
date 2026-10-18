import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  configure: vi.fn(), logIn: vi.fn(), getOfferings: vi.fn(),
  purchasePackage: vi.fn(), restorePurchases: vi.fn(), sync: vi.fn(),
}));
vi.mock("./revenuecat.functions", () => ({
  getRevenueCatConfiguration: vi.fn(async () => ({ iosKey: "test-public-key", entitlementId: "actual-entitlement" })),
  syncRevenueCatSubscription: mocks.sync,
}));
vi.mock("@revenuecat/purchases-capacitor", () => ({ Purchases: mocks }));
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); vi.resetModules(); });
function native() {
  vi.stubGlobal("window", { Capacitor: { isNativePlatform: () => true, getPlatform: () => "ios" } });
}
describe("native Apple purchases", () => {
  it("rejects an empty current Offering without buying or granting access", async () => {
    native();
    mocks.getOfferings.mockResolvedValue({ current: { identifier: "default", monthly: null, annual: null } });
    const iap = await import("./iap");
    await iap.initIap("signed-in-user");
    const result = await iap.purchasePlan("monthly");
    expect(result.ok).toBe(false);
    expect(result.error).toContain('"default"');
    expect(mocks.purchasePackage).not.toHaveBeenCalled();
    expect(mocks.sync).not.toHaveBeenCalled();
  });
  it("does not offer native purchases in a browser", async () => {
    const iap = await import("./iap");
    expect(iap.isIapAvailable()).toBe(false);
    expect((await iap.purchasePlan("monthly")).ok).toBe(false);
    expect(mocks.purchasePackage).not.toHaveBeenCalled();
  });
  it("uses the current Offering package, not an invented product identifier", async () => {
    native();
    const monthly = { product: { identifier: "merchant-actual-month", priceString: "14,99 €" } };
    mocks.getOfferings.mockResolvedValue({ current: { monthly, annual: null } });
    mocks.purchasePackage.mockResolvedValue({ customerInfo: { entitlements: { active: {
      "actual-entitlement": { isActive: true, expirationDate: null },
    } } } });
    mocks.sync.mockResolvedValue({ active: true });
    const iap = await import("./iap");
    await iap.initIap("signed-in-user");
    expect((await iap.getIapPrices()).monthly).toBe("14,99 €");
    expect(await iap.purchasePlan("monthly")).toEqual({ ok: true });
    expect(mocks.purchasePackage).toHaveBeenCalledWith({ aPackage: monthly });
    expect((await iap.purchasePlan("yearly")).ok).toBe(false);
  });
  it("handles cancellation without granting access", async () => {
    native();
    mocks.getOfferings.mockResolvedValue({ current: { monthly: { product: {} }, annual: null } });
    mocks.purchasePackage.mockRejectedValue({ code: 1 });
    const iap = await import("./iap");
    await iap.initIap("signed-in-user");
    expect(await iap.purchasePlan("monthly")).toEqual({ ok: false, cancelled: true });
    expect(mocks.sync).not.toHaveBeenCalled();
  });
  it("does not unlock when server verification reports inactive", async () => {
    native();
    mocks.restorePurchases.mockResolvedValue({ customerInfo: { entitlements: { active: {
      "actual-entitlement": { isActive: true, expirationDate: null },
    } } } });
    mocks.sync.mockResolvedValue({ active: false });
    const iap = await import("./iap");
    await iap.initIap("signed-in-user");
    expect((await iap.restorePurchases()).ok).toBe(false);
  });
});