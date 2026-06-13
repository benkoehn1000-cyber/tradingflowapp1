import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

type NotifPrefs = {
  dailySummary?: boolean;
  weeklySummary?: boolean;
};

function readPrefs(): NotifPrefs {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem("notifPrefs");
    if (!raw) return { dailySummary: true, weeklySummary: true };
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function weekKey() {
  const d = new Date();
  const onejan = new Date(d.getFullYear(), 0, 1);
  const week = Math.ceil(((d.getTime() - onejan.getTime()) / 86400000 + onejan.getDay() + 1) / 7);
  return `${d.getFullYear()}-W${week}`;
}

function fmt(n: number) {
  const sign = n > 0 ? "+" : n < 0 ? "-" : "";
  return `${sign}$${Math.abs(n).toFixed(2)}`;
}

async function maybeSendDaily(userId: string) {
  const key = `notif.dailySummary.${todayKey()}`;
  if (localStorage.getItem(key)) return;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const { data } = await supabase
    .from("trades")
    .select("pnl, outcome")
    .eq("user_id", userId)
    .gte("traded_at", start.toISOString());
  if (!data || data.length === 0) return;
  const pnl = data.reduce((s, t) => s + (Number(t.pnl) || 0), 0);
  const wins = data.filter((t) => t.outcome === "win").length;
  new Notification("📊 Today's trading recap", {
    body: `${data.length} trade${data.length === 1 ? "" : "s"} · ${wins} win${wins === 1 ? "" : "s"} · P&L ${fmt(pnl)}`,
    icon: "/icon-192.png",
  });
  localStorage.setItem(key, "1");
}

async function maybeSendWeekly(userId: string) {
  // Only send on Sundays
  if (new Date().getDay() !== 0) return;
  const key = `notif.weeklySummary.${weekKey()}`;
  if (localStorage.getItem(key)) return;
  const start = new Date();
  start.setDate(start.getDate() - 7);
  start.setHours(0, 0, 0, 0);
  const { data } = await supabase
    .from("trades")
    .select("pnl, outcome")
    .eq("user_id", userId)
    .gte("traded_at", start.toISOString());
  if (!data || data.length === 0) return;
  const pnl = data.reduce((s, t) => s + (Number(t.pnl) || 0), 0);
  const wins = data.filter((t) => t.outcome === "win").length;
  const wr = data.length ? Math.round((wins / data.length) * 100) : 0;
  new Notification("📈 Your week in review", {
    body: `${data.length} trades · ${wr}% win rate · P&L ${fmt(pnl)}`,
    icon: "/icon-192.png",
  });
  localStorage.setItem(key, "1");
}

export function useSummaryNotifications() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("Notification" in window)) return;
    if (Notification.permission !== "granted") return;
    const prefs = readPrefs();
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getUser();
      if (cancelled || !data.user) return;
      try {
        if (prefs.dailySummary !== false) await maybeSendDaily(data.user.id);
        if (prefs.weeklySummary !== false) await maybeSendWeekly(data.user.id);
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, []);
}
