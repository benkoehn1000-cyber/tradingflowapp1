import { describe, expect, it } from "vitest";
import { requiresSubscription } from "./subscription-access";

describe("required subscription", () => {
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
