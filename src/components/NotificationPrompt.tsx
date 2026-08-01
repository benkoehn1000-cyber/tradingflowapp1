import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { subscribeForPush, isPushSupported, isStandaloneWebApp } from "@/lib/push";

const DISMISS_KEY = "notifPromptDismissed.v1";
const DEFAULT_PREFS = {
  newDay: true,
  feedNews: true,
  highImpact: true,
  chatMessages: true,
  dailySummary: true,
  weeklySummary: true,
  goalReminders: true,
};

export function NotificationPrompt() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!isPushSupported()) return;
    if (Notification.permission === "granted") {
      try {
        const saved = JSON.parse(localStorage.getItem("notifPrefs") || "{}");
        subscribeForPush({
          daily: saved.dailySummary ?? true,
          weekly: saved.weeklySummary ?? true,
          goalReminders: saved.goalReminders ?? true,
        }).catch(() => {});
      } catch {
        subscribeForPush({ daily: true, weekly: true, goalReminders: true }).catch(() => {});
      }
      return;
    }
    if (Notification.permission !== "default") return;
    if (localStorage.getItem(DISMISS_KEY)) return;
    // iOS: only useful from the home-screen app
    const isiOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (isiOS && !isStandaloneWebApp()) return;
    const t = setTimeout(() => setOpen(true), 1500);
    return () => clearTimeout(t);
  }, []);

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {}
    setOpen(false);
  };

  const enable = async () => {
    setBusy(true);
    try {
      // Save all local prefs ON
      try {
        localStorage.setItem("notifPrefs", JSON.stringify(DEFAULT_PREFS));
      } catch {}
      const reg = await subscribeForPush({ daily: true, weekly: true, goalReminders: true });
      if (Notification.permission === "granted") {
        try {
          await reg.showNotification("Notifications enabled", {
            body: "You're all set — daily summary, news and goal updates.",
            icon: "/icon-192.png",
            badge: "/icon-192.png",
            data: { url: "/dashboard" },
          });
        } catch {}
        toast.success("Notifications enabled");
      }
      dismiss();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not enable notifications");
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-x-0 bottom-24 z-[60] mx-auto w-[92%] max-w-md animate-fade-in md:bottom-6">
      <div className="glass-strong rounded-3xl border border-primary/30 p-4 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/15 ring-1 ring-primary/30">
            <Bell className="h-5 w-5 text-primary" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Turn on notifications</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Get your daily recap, news and goal reminders. You can change this anytime in
              settings.
            </p>
            <div className="mt-3 flex gap-2">
              <Button size="sm" onClick={enable} disabled={busy} className="flex-1">
                {busy ? "Enabling…" : "Enable all"}
              </Button>
              <Button size="sm" variant="ghost" onClick={dismiss} disabled={busy}>
                Not now
              </Button>
            </div>
          </div>
          <button
            onClick={dismiss}
            className="ml-1 text-muted-foreground/70 hover:text-foreground"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
