export type ConsentKey = "analytics" | "personalization" | "marketing" | "crashReports";

export type ConsentState = Record<ConsentKey, boolean>;

const KEY = "app.consent.v1";

export const CONSENT_KEYS: ConsentKey[] = [
  "analytics",
  "personalization",
  "marketing",
  "crashReports",
];

export const DEFAULT_CONSENT: ConsentState = {
  analytics: false,
  personalization: false,
  marketing: false,
  crashReports: true,
};

export function getConsent(): ConsentState {
  if (typeof window === "undefined") return { ...DEFAULT_CONSENT };
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_CONSENT };
    const parsed = JSON.parse(raw) as Partial<ConsentState>;
    return { ...DEFAULT_CONSENT, ...parsed };
  } catch {
    return { ...DEFAULT_CONSENT };
  }
}

export function setConsent(next: Partial<ConsentState>) {
  const merged = { ...getConsent(), ...next };
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...merged, updatedAt: Date.now() }));
  } catch {}
  return merged;
}

export function hasConsent(key: ConsentKey) {
  return getConsent()[key] === true;
}
