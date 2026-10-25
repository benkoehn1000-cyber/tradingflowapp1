/**
 * The last provider-verified access decision, kept on the device so a returning
 * account is never held on a waiting screen while the check runs again.
 */
export const ACCESS_CACHE_KEY = "tj_access_cache";

/** Older decisions are only trusted long enough to cover an ordinary relaunch. */
export const ACCESS_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export type AccessSnapshot = {
  userId: string;
  tier: "free" | "pro";
  plan: string | null;
  expiresAt: string | null;
  at: number;
};

function accessStore(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function writeAccessSnapshot(snapshot: AccessSnapshot) {
  try {
    accessStore()?.setItem(ACCESS_CACHE_KEY, JSON.stringify(snapshot));
  } catch {}
}

/** Returns null whenever the stored decision cannot describe this account. */
export function readAccessSnapshot(
  userId: string | null | undefined,
  now = Date.now(),
): AccessSnapshot | null {
  if (!userId) return null;
  const raw = accessStore()?.getItem(ACCESS_CACHE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AccessSnapshot> | null;
    if (!parsed || parsed.userId !== userId) return null;
    if (typeof parsed.at !== "number" || now - parsed.at > ACCESS_CACHE_MAX_AGE_MS) return null;
    if (parsed.tier !== "free" && parsed.tier !== "pro") return null;
    const expiresAt = typeof parsed.expiresAt === "string" ? parsed.expiresAt : null;
    if (parsed.tier === "pro" && expiresAt && new Date(expiresAt).getTime() <= now) return null;
    return {
      userId,
      tier: parsed.tier,
      plan: typeof parsed.plan === "string" ? parsed.plan : null,
      expiresAt,
      at: parsed.at,
    };
  } catch {
    return null;
  }
}

export function clearAccessSnapshot() {
  try {
    accessStore()?.removeItem(ACCESS_CACHE_KEY);
  } catch {}
}

/**
 * The account id from the persisted auth session. The auth client resolves it
 * only after an async storage read, so this lets the cached access decision be
 * applied on the very first render instead of after another round trip.
 */
export function readPersistedUserId(): string | null {
  try {
    const store = accessStore();
    if (!store || typeof store.key !== "function" || typeof store.length !== "number") {
      return null;
    }
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i);
      if (!key || !key.startsWith("sb-") || !key.endsWith("-auth-token")) continue;
      const raw = store.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as
        | { user?: { id?: string }; currentSession?: { user?: { id?: string } } }
        | null;
      const id = parsed?.user?.id ?? parsed?.currentSession?.user?.id;
      if (typeof id === "string" && id) return id;
    }
  } catch {}
  return null;
}

export function isSnapshotPro(
  snapshot: AccessSnapshot | null,
  now = Date.now(),
): boolean {
  if (!snapshot || snapshot.tier !== "pro") return false;
  return !snapshot.expiresAt || new Date(snapshot.expiresAt).getTime() > now;
}
