import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ACCESS_CACHE_KEY,
  ACCESS_CACHE_MAX_AGE_MS,
  clearAccessSnapshot,
  isSnapshotPro,
  readAccessSnapshot,
  readPersistedUserId,
  writeAccessSnapshot,
} from "./subscription-cache";

function fakeStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

/** Storage that also exposes the positional read the auth session lookup uses. */
function authSessionStorage(entries: Record<string, string>) {
  const data = new Map(Object.entries(entries));
  const keys = [...data.keys()];
  return {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    key: (i: number) => keys[i] ?? null,
    length: keys.length,
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("cached access decision", () => {
  it("reuses the verified decision for the same account", () => {
    vi.stubGlobal("localStorage", fakeStorage());
    writeAccessSnapshot({ userId: "a", tier: "pro", plan: "monthly", expiresAt: null, at: 1000 });
    expect(readAccessSnapshot("a", 1000)).toEqual({
      userId: "a",
      tier: "pro",
      plan: "monthly",
      expiresAt: null,
      at: 1000,
    });
  });

  it("never describes a different account", () => {
    vi.stubGlobal("localStorage", fakeStorage());
    writeAccessSnapshot({ userId: "a", tier: "pro", plan: null, expiresAt: null, at: 1000 });
    expect(readAccessSnapshot("b", 1000)).toBeNull();
    expect(readAccessSnapshot(undefined, 1000)).toBeNull();
  });

  it("stops trusting a decision once it is too old", () => {
    vi.stubGlobal("localStorage", fakeStorage());
    writeAccessSnapshot({ userId: "a", tier: "pro", plan: null, expiresAt: null, at: 0 });
    expect(readAccessSnapshot("a", ACCESS_CACHE_MAX_AGE_MS + 1)).toBeNull();
    expect(readAccessSnapshot("a", ACCESS_CACHE_MAX_AGE_MS)).toEqual({
      userId: "a",
      tier: "pro",
      plan: null,
      expiresAt: null,
      at: 0,
    });
  });

  it("drops a premium decision whose own expiry has passed", () => {
    vi.stubGlobal("localStorage", fakeStorage());
    writeAccessSnapshot({
      userId: "a",
      tier: "pro",
      plan: "admin",
      expiresAt: "2030-01-01T00:00:00Z",
      at: Date.parse("2029-01-01"),
    });
    expect(readAccessSnapshot("a", Date.parse("2030-06-01"))).toBeNull();
  });

  it("ignores damaged storage instead of unlocking", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => "{not json",
      setItem: () => {},
      removeItem: () => {},
    } as unknown as Storage);
    expect(readAccessSnapshot("a")).toBeNull();
    expect(isSnapshotPro(null)).toBe(false);
  });

  it("keeps an admin grant without expiry and rejects an expired store plan", () => {
    expect(isSnapshotPro({ userId: "a", tier: "pro", plan: "admin", expiresAt: null, at: 0 })).toBe(true);
    expect(
      isSnapshotPro(
        { userId: "a", tier: "pro", plan: "yearly", expiresAt: "2030-01-01T00:00:00Z", at: 0 },
        Date.parse("2030-02-01"),
      ),
    ).toBe(false);
    expect(isSnapshotPro({ userId: "a", tier: "free", plan: null, expiresAt: null, at: 0 })).toBe(false);
  });

  it("forgets the decision when the account signs out", () => {
    const storage = fakeStorage();
    vi.stubGlobal("localStorage", storage);
    writeAccessSnapshot({ userId: "a", tier: "pro", plan: null, expiresAt: null, at: 1000 });
    clearAccessSnapshot();
    expect(storage.getItem(ACCESS_CACHE_KEY)).toBeNull();
    expect(readAccessSnapshot("a", 1000)).toBeNull();
  });

  it("reads the account id from the persisted auth session", () => {
    vi.stubGlobal(
      "localStorage",
      authSessionStorage({
        "sb-wxwbzdtcszazxaypaqyc-auth-token": JSON.stringify({ user: { id: "u-1" } }),
        theme: "dark",
      }),
    );
    expect(readPersistedUserId()).toBe("u-1");
  });

  it("reads the account id from a nested session object", () => {
    vi.stubGlobal(
      "localStorage",
      authSessionStorage({
        "sb-ref-auth-token": JSON.stringify({ currentSession: { user: { id: "u-2" } } }),
      }),
    );
    expect(readPersistedUserId()).toBe("u-2");
  });

  it("has no account id before a session is stored", () => {
    vi.stubGlobal("localStorage", authSessionStorage({ theme: "dark" }));
    expect(readPersistedUserId()).toBeNull();
  });
});
