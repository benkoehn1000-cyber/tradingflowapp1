import { supabase } from "@/integrations/supabase/client";
import { VAPID_PUBLIC_KEY } from "@/lib/vapid";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function asUint8Array(buf: BufferSource | null): Uint8Array {
  if (!buf) return new Uint8Array(0);
  return ArrayBuffer.isView(buf)
    ? new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
    : new Uint8Array(buf);
}

function bufToBase64(buf: BufferSource | null) {
  const bytes = asUint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

function bufToBase64Url(buf: BufferSource | null) {
  return bufToBase64(buf).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function isPushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function isStandaloneWebApp() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as any).standalone === true
  );
}

export async function ensurePermission() {
  if (!("Notification" in window)) return "unsupported" as const;
  if (Notification.permission === "granted") return "granted" as const;
  if (Notification.permission === "denied") return "denied" as const;
  const p = await Notification.requestPermission();
  return p;
}

async function getRegistration() {
  const reg = await navigator.serviceWorker.register("/push-sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  return reg;
}

export async function subscribeForPush(prefs: {
  daily: boolean;
  weekly: boolean;
  goalReminders?: boolean;
}) {
  if (!isPushSupported()) throw new Error("Push not supported on this device");
  const isiOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (isiOS && !isStandaloneWebApp()) {
    throw new Error(
      "On iPhone, open Trading Flow from the Home Screen icon before enabling notifications.",
    );
  }
  const perm = await ensurePermission();
  if (perm !== "granted") throw new Error("Notifications permission denied");

  const reg = await getRegistration();
  let sub = await reg.pushManager.getSubscription();
  const previousEndpoint = sub?.endpoint;
  const savedKey = localStorage.getItem("pushVapidPublicKey.v1");
  const currentKey = sub?.options?.applicationServerKey
    ? bufToBase64Url(sub.options.applicationServerKey)
    : "";
  if (sub && (savedKey !== VAPID_PUBLIC_KEY || (currentKey && currentKey !== VAPID_PUBLIC_KEY))) {
    await sub.unsubscribe();
    sub = null;
  }
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    });
  }

  const { data: user } = await supabase.auth.getUser();
  if (!user.user) throw new Error("Not signed in");

  const endpoint = sub.endpoint;
  const p256dh = bufToBase64(sub.getKey("p256dh"));
  const auth = bufToBase64(sub.getKey("auth"));
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      user_id: user.user.id,
      endpoint,
      p256dh,
      auth,
      timezone,
      language: (
        localStorage.getItem("app.language") ||
        (navigator.language || "en").slice(0, 2) ||
        "en"
      ).toLowerCase(),
      daily_enabled: prefs.daily,
      weekly_enabled: prefs.weekly,
      goal_reminders_enabled: prefs.goalReminders ?? true,
      news_alerts_enabled: true,
    },
    { onConflict: "endpoint" },
  );
  if (error) throw error;

  if (previousEndpoint && previousEndpoint !== endpoint) {
    await supabase.from("push_subscriptions").delete().eq("endpoint", previousEndpoint);
  }
  localStorage.setItem("pushVapidPublicKey.v1", VAPID_PUBLIC_KEY);

  return reg;
}

export async function updatePushPrefs(prefs: {
  daily?: boolean;
  weekly?: boolean;
  goalReminders?: boolean;
  newsAlerts?: boolean;
  newsCalendar?: boolean;
  newsFeed?: boolean;
  language?: string;
}) {
  if (!isPushSupported()) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    const { data: user } = await supabase.auth.getUser();
    if (!user.user) return;
    await supabase
      .from("push_subscriptions")
      .update({
        ...(prefs.daily !== undefined ? { daily_enabled: prefs.daily } : {}),
        ...(prefs.weekly !== undefined ? { weekly_enabled: prefs.weekly } : {}),
        ...(prefs.goalReminders !== undefined
          ? { goal_reminders_enabled: prefs.goalReminders }
          : {}),
        ...(prefs.newsAlerts !== undefined ? { news_alerts_enabled: prefs.newsAlerts } : {}),
        ...(prefs.newsCalendar !== undefined ? { news_calendar_enabled: prefs.newsCalendar } : {}),
        ...(prefs.newsFeed !== undefined ? { news_feed_enabled: prefs.newsFeed } : {}),
        ...(prefs.language !== undefined ? { language: prefs.language } : {}),
      })
      .eq("endpoint", sub.endpoint);
  } catch {}
}

export async function unsubscribePush() {
  if (!isPushSupported()) return;
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  await sub.unsubscribe();
}
