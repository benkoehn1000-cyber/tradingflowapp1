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

  it("creates a stable public token only when the owner explicitly shares", async () => {
    const tradeId = crypto.randomUUID();
    const created = await request("/rest/v1/trades", {
      id: tradeId, user_id: process.env.SECURITY_TEST_USER, title: "Temporary security boundary check",
      asset: "TEST", notes: "PRIVATE MEMO MUST NEVER BE PUBLIC", pnl: 12,
    });
    expect(created.ok).toBe(true);
    try {
      const read = async (token: string) => {
        const response = await request("/rest/v1/rpc/get_shared_trade", { _token: token }, false);
        expect(response.ok).toBe(true);
        return response.json();
      };
      expect(await read(tradeId)).toBeNull();
      const anonymousCreate = await request("/rest/v1/rpc/create_trade_share", { _trade_id: tradeId }, false);
      expect(anonymousCreate.ok).toBe(false);
      const missing = await request("/rest/v1/rpc/create_trade_share", { _trade_id: crypto.randomUUID() });
      expect(missing.ok).toBe(false);
      const first = await request("/rest/v1/rpc/create_trade_share", { _trade_id: tradeId });
      expect(first.ok).toBe(true);
      const token = await first.json() as string;
      expect(token).not.toBe(tradeId);
      expect(token).toMatch(/^[a-f0-9-]{36}$/);
      const second = await request("/rest/v1/rpc/create_trade_share", { _trade_id: tradeId });
      expect(second.ok).toBe(true);
      expect(await second.json()).toBe(token);
      expect(await read(tradeId)).toBeNull();
      const shared = await read(token);
      expect(shared.asset).toBe("TEST");
      expect(shared.pnl).toBe(12);
      expect(shared).not.toHaveProperty("notes");
      expect(shared).not.toHaveProperty("user_id");
      const direct = await fetch(`${process.env.SECURITY_TEST_URL}/rest/v1/trade_shares?token=eq.${token}`, {
        headers: { apikey: process.env.SECURITY_TEST_KEY ?? "" },
      });
      // Default SELECT grants may return an empty RLS-filtered list instead of 403.
      if (direct.ok) expect(await direct.json()).toEqual([]);
      else expect([401, 403]).toContain(direct.status);
    } finally {
      const removed = await fetch(`${process.env.SECURITY_TEST_URL}/rest/v1/trades?id=eq.${tradeId}`, {
        method: "DELETE", headers: {
          apikey: process.env.SECURITY_TEST_KEY ?? "",
          Authorization: `Bearer ${process.env.SECURITY_TEST_TOKEN}`,
        },
      });
      expect(removed.ok).toBe(true);
    }
  });
});