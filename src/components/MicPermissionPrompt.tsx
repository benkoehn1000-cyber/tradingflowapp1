import { useEffect, useState } from "react";
import { Mic, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const DISMISS_KEY = "micPromptDismissed.v1";

export function MicPermissionPrompt() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!navigator.mediaDevices?.getUserMedia) return;
    if (localStorage.getItem(DISMISS_KEY)) return;
    // If permission is already granted/denied, skip
    const anyNav = navigator as any;
    if (anyNav.permissions?.query) {
      anyNav.permissions
        .query({ name: "microphone" as PermissionName })
        .then((res: PermissionStatus) => {
          if (res.state === "prompt") {
            const t = setTimeout(() => setOpen(true), 2500);
            return () => clearTimeout(t);
          }
        })
        .catch(() => {
          const t = setTimeout(() => setOpen(true), 2500);
          return () => clearTimeout(t);
        });
    } else {
      const t = setTimeout(() => setOpen(true), 2500);
      return () => clearTimeout(t);
    }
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
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Stop tracks immediately — we only need the permission grant
      stream.getTracks().forEach((t) => t.stop());
      toast.success("Microphone enabled");
      dismiss();
    } catch (e: any) {
      toast.error(e?.message || "Microphone access denied");
      dismiss();
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-x-0 bottom-44 z-[60] mx-auto w-[92%] max-w-md animate-fade-in md:bottom-24">
      <div className="glass-strong rounded-3xl border border-primary/30 p-4 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/15 ring-1 ring-primary/30">
            <Mic className="h-5 w-5 text-primary" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Enable microphone</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Allow mic access so you can dictate trade notes and journal entries with your voice.
            </p>
            <div className="mt-3 flex gap-2">
              <Button size="sm" onClick={enable} disabled={busy} className="flex-1">
                {busy ? "Requesting…" : "Allow microphone"}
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
