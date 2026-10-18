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