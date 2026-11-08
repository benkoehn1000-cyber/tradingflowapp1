import { describe, expect, it } from "vitest";

// Explicit opt-in: run against the real backend using a securely minted session.
const enabled = Boolean(process.env.SECURITY_TEST_URL && process.env.SECURITY_TEST_TOKEN && process.env.SECURITY_TEST_KEY && process.env.SECURITY_TEST_USER);
describe.skipIf(!enabled)("live security boundaries", () => {
  const request = async (path: string, body: unknown, authenticated = true, method = "POST") => {
    const headers = new Headers({ "Content-Type": "application/json", apikey: process.env.SECURITY_TEST_KEY ?? "" });
    if (authenticated) headers.set("Authorization", `Bearer ${process.env.SECURITY_TEST_TOKEN}`);
    return fetch(`${process.env.SECURITY_TEST_URL}${path}`, { method, headers, body: JSON.stringify(body) });
  };

  it("rejects anonymous invitation redemption", async () => {
    const response = await request("/rest/v1/rpc/redeem_group_invite", { _code: "invalid-security-test" }, false);
    expect(response.ok).toBe(false);
    expect([401, 403]).toContain(response.status);
  });

  it("rejects invalid invitations for a signed-in account", async () => {
    const response = await request("/rest/v1/rpc/redeem_group_invite", { _code: "invalid-security-test" });
    expect(response.ok).toBe(false);
    const result = await response.json() as { message?: string };
    expect(["Invalid invite code", "Pro subscription required"]).toContain(result.message);
  });

  it("rejects self-assigned subscription plans", async () => {
    const response = await request(`/rest/v1/profiles?id=eq.${process.env.SECURITY_TEST_USER}`, { subscription_plan: "unauthorized-security-test" }, true, "PATCH");
    expect(response.ok).toBe(false);
    const result = await response.json() as { message?: string };
    expect(result.message).toContain("Subscription fields are server managed");
  });
});