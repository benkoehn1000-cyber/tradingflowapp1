import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ bridge: vi.fn(), sync: vi.fn() }));
vi.mock("despia-native", () => ({ default: mocks.bridge }));
vi.mock("./revenuecat.functions", () => ({ syncRevenueCatSubscription: mocks.sync }));

function native() {
  vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 iPhone despia" });
  vi.stubGlobal("window", { setTimeout, clearTimeout });
  mocks.bridge.mockResolvedValue(undefined);
}
afterEach(() => { vi.unstubAllGlobals(); vi.resetAllMocks(); vi.useRealTimers(); });

describe("Despia Apple purchases", () => {
  it("recognizes Despia iOS but not Safari or Despia Android", async () => {
    native();
    const { isDespiaIos } = await import("./despia-iap");
    expect(isDespiaIos()).toBe(true);
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 iPhone Safari" });
    expect(isDespiaIos()).toBe(false);
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 Android despia" });
    expect(isDespiaIos()).toBe(false);
  });
  it("sends the configured product and signed-in account, then requires server verification", async () => {
    native();
    mocks.sync.mockResolvedValue({ active: true });
    const { purchaseDespiaProduct } = await import("./despia-iap");
    const result = purchaseDespiaProduct("signed-in-user", "tf_pro_monthly");
    await vi.waitFor(() => expect(mocks.bridge).toHaveBeenCalledWith("revenuecat://purchase?external_id=signed-in-user&product=tf_pro_monthly"));
    expect(mocks.sync).not.toHaveBeenCalled();
    (window as Window & { onRevenueCatPurchase?: () => void }).onRevenueCatPurchase?.();
    expect(await result).toEqual({ ok: true });
    expect(mocks.sync).toHaveBeenCalledTimes(1);
  });
  it("never unlocks an unverified purchase callback", async () => {
    vi.useFakeTimers();
    native();
    mocks.sync.mockResolvedValue({ active: false });
    const { purchaseDespiaProduct } = await import("./despia-iap");
    const result = purchaseDespiaProduct("user", "tf_pro_yearly");
    await vi.advanceTimersByTimeAsync(0);
    (window as Window & { onRevenueCatPurchase?: () => void }).onRevenueCatPurchase?.();
    await vi.advanceTimersByTimeAsync(4500);
    expect((await result).ok).toBe(false);
    expect(mocks.sync).toHaveBeenCalledTimes(4);
  });
  it("times out a missing or cancelled native purchase without unlocking", async () => {
    vi.useFakeTimers();
    native();
    const { purchaseDespiaProduct } = await import("./despia-iap");
    const result = purchaseDespiaProduct("user", "tf_pro_monthly");
    await vi.advanceTimersByTimeAsync(90_000);
    expect((await result).ok).toBe(false);
    expect(mocks.sync).not.toHaveBeenCalled();
    expect((window as Window & { onRevenueCatPurchase?: () => void }).onRevenueCatPurchase).toBeUndefined();
  });
  it("restores for the signed-in account and verifies independently of native history", async () => {
    native();
    mocks.sync.mockResolvedValue({ active: true });
    const { restoreDespiaPurchases } = await import("./despia-iap");
    const result = restoreDespiaPurchases("current-user");
    await vi.waitFor(() => expect(mocks.bridge).toHaveBeenCalledWith("revenuecat://center?external_id=current-user"));
    (window as Window & { onRevenueCatCenter?: (event: { event: string }) => void }).onRevenueCatCenter?.({ event: "restoreCompleted" });
    expect(await result).toEqual({ ok: true });
    expect(mocks.bridge).toHaveBeenCalledWith("getpurchasehistory://", ["restoredData"]);
    expect(mocks.sync).toHaveBeenCalledTimes(1);
  });
});