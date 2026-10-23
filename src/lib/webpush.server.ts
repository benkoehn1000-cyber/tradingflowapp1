// Cloudflare Workers-compatible Web Push sender.
//
// The `web-push` npm package targets Node and silently breaks under workerd;
// this helper uses Web Crypto (available in Workers) via the
// `webpush-webcrypto` library instead. VAPID keys are read in the same format
// the `web-push` CLI produces (base64url raw 65-byte public, base64url raw
// 32-byte private) and converted to CryptoKey via JWK import.

import { ApplicationServerKeys, generatePushHTTPRequest } from "webpush-webcrypto";
import { isAllowedPushEndpoint } from './push-security';

function b64urlToBytes(s: string): Uint8Array {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const b64 = (s + pad).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToB64url(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

let cachedKeys: ApplicationServerKeys | null = null;
let cachedPublic = "";
let cachedPrivate = "";

async function getApplicationKeys(
  publicKeyB64Url: string,
  privateKeyB64Url: string,
): Promise<ApplicationServerKeys> {
  if (cachedKeys && cachedPublic === publicKeyB64Url && cachedPrivate === privateKeyB64Url) {
    return cachedKeys;
  }

  const pub = b64urlToBytes(publicKeyB64Url);
  if (pub.length !== 65 || pub[0] !== 0x04) {
    throw new Error("VAPID public key must be 65-byte uncompressed P-256 point");
  }
  const x = bytesToB64url(pub.slice(1, 33));
  const y = bytesToB64url(pub.slice(33, 65));
  const d = privateKeyB64Url.replace(/-/g, "-").replace(/_/g, "_").replace(/=+$/g, "");

  const publicKey = await crypto.subtle.importKey(
    "jwk",
    { kty: "EC", crv: "P-256", x, y, ext: true },
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    [],
  );
  const privateKey = await crypto.subtle.importKey(
    "jwk",
    { kty: "EC", crv: "P-256", x, y, d, ext: true },
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign"],
  );

  cachedKeys = new ApplicationServerKeys(publicKey, privateKey);
  cachedPublic = publicKeyB64Url;
  cachedPrivate = privateKeyB64Url;
  return cachedKeys;
}

export interface PushTarget {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export interface PushSendResult {
  ok: boolean;
  status: number;
  body?: string;
}

export interface VapidConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
}

export async function sendWebPush(
  vapid: VapidConfig,
  target: PushTarget,
  payload: string,
  options: { ttl?: number; urgency?: "very-low" | "low" | "normal" | "high" } = {},
): Promise<PushSendResult> {
  if (!isAllowedPushEndpoint(target.endpoint)) return { ok: false, status: 400 };
  const keys = await getApplicationKeys(vapid.publicKey, vapid.privateKey);
  const { headers, body, endpoint } = await generatePushHTTPRequest({
    applicationServerKeys: keys,
    payload,
    target,
    adminContact: vapid.subject.replace(/^mailto:/, ""),
    ttl: options.ttl ?? 60,
    urgency: options.urgency ?? "normal",
  });

  if (!isAllowedPushEndpoint(endpoint)) return { ok: false, status: 400 };
  const res = await fetch(endpoint, { method: "POST", headers, body, redirect: 'error', signal: AbortSignal.timeout(15_000) });
  let txt = "";
  if (!res.ok) {
    try {
      txt = await res.text();
    } catch {}
  }
  return { ok: res.ok, status: res.status, body: txt };
}
