import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-start", () => ({
  createServerOnlyFn: (fn: unknown) => fn,
}));

import { readRevenueCatState } from "./revenuecat-state";

afterEach(() => vi.unstubAllGlobals());

describe("RevenueCat entitlement parsing", () => {
  const config = {
    apiKey: "test-key",
    userId: "test-user",
    entitlementId: "test-entitlement",
    monthlyProduct: "test-monthly",
    yearlyProduct: "test-yearly",
  };

  it("reads the product and expiry from a named entitlement", async () => {
    const expiry = new Date(Date.now() + 86_400_000).toISOString();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({
      subscriber: { entitlements: {
        "test-entitlement": { product_identifier: "test-monthly", expires_date: expiry },
      } },
    })));
    expect(await readRevenueCatState(config)).toEqual({
      active: true, plan: "monthly", expiresAt: expiry,
    });
  });

  it("does not grant access when the entitlement is absent", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({
      subscriber: { entitlements: {} },
    })));
    expect(await readRevenueCatState(config)).toMatchObject({ active: false, plan: null });
  });

  it("rejects malformed entitlement values", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({
      subscriber: { entitlements: { "test-entitlement": {} } },
    })));
    await expect(readRevenueCatState(config)).rejects.toThrow();
  });
});