import { describe, expect, it } from "vitest";
import { requiresSubscription, subscriptionView, subscribedTradeAccess } from "./subscription-access";

describe("required subscription", () => {
  it("allows unlimited trades for subscribers without a daily quota", () => {
    expect(subscribedTradeAccess(true)).toEqual({ canAddTrade: true, dailyTradeLimit: Infinity });
  });
  it("does not grant a free daily trade outside subscription access", () => {
    expect(subscribedTradeAccess(false)).toEqual({ canAddTrade: false, dailyTradeLimit: 0 });
  });
  it("never displays the paywall before a subscribed account is verified", () => {
    expect(subscriptionView(false, false, true)).toBe("checking");
    expect(subscriptionView(false, true, false)).toBe("content");
  });
  it("blocks unpaid accounts after verification, including reloads", () => {
    expect(subscriptionView(false, false, true)).toBe("checking");
    expect(subscriptionView(false, false, false)).toBe("paywall");
  });
  it("keeps registration available while checking access", () => {
    expect(subscriptionView(true, false, true)).toBe("content");
  });
  it("shows a service notice when the check could not be answered", () => {
    expect(subscriptionView(false, false, false, true)).toBe("unavailable");
    // A real answer still decides normally: unpaid stays on the purchase screen.
    expect(subscriptionView(false, false, false, false)).toBe("paywall");
    expect(subscriptionView(false, true, false, false)).toBe("content");
  });
  it("blocks an unpaid account on every launch", () => {
    expect(requiresSubscription(false, false)).toBe(true);
    expect(requiresSubscription(false, false)).toBe(true);
  });
  it("allows the app only after verified premium access", () => {
    expect(requiresSubscription(false, true)).toBe(false);
  });
  it("allows registration before asking for payment", () => {
    expect(requiresSubscription(true, false)).toBe(false);
  });
});
import { isManualGrantActive } from "./subscription-access";
import { describe as d2, it as i2, expect as e2 } from "vitest";
d2("admin-granted access", () => {
  i2("keeps an admin grant without expiry", () => e2(isManualGrantActive("pro", "admin", null)).toBe(true));
  i2("keeps a free month until it expires", () => {
    e2(isManualGrantActive("pro", "free_month", "2030-01-01T00:00:00Z", Date.parse("2029-12-01"))).toBe(true);
    e2(isManualGrantActive("pro", "free_month", "2030-01-01T00:00:00Z", Date.parse("2030-02-01"))).toBe(false);
  });
  i2("does not keep App Store plans", () => e2(isManualGrantActive("pro", "monthly", null)).toBe(false));
});
