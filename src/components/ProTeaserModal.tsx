import { useEffect, useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Crown, Sparkles, TrendingUp, ArrowRight } from "lucide-react";
import { openPaywall } from "@/hooks/use-subscription";

/**
 * A "cool" intro popup shown to free users when they open the app.
 * It's a teaser — clicking the CTA opens the real PaywallModal where
 * they can actually subscribe.
 */
export function ProTeaserModal() {
  const [open, setOpen] = useState(false);

  // Expose a tiny global trigger so _authenticated.tsx can fire it.
  useEffect(() => {
    const handler = () => setOpen(true);
    window.addEventListener("zt:open-teaser", handler);
    return () => window.removeEventListener("zt:open-teaser", handler);
  }, []);

  const handleSeePlans = () => {
    setOpen(false);
    // small delay so the close animation finishes before paywall opens
    setTimeout(() => openPaywall("generic"), 180);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="overflow-hidden border-white/10 bg-card p-0 sm:max-w-sm">
        {/* Hero */}
        <div className="relative overflow-hidden px-6 pt-10 pb-8 text-center">
          {/* layered glow background */}
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-primary/25 blur-3xl" />
            <div className="absolute top-10 left-1/2 h-40 w-64 -translate-x-1/2 rounded-full bg-accent/20 blur-2xl" />
          </div>

          {/* floating crown */}
          <div className="relative mx-auto mb-5 flex h-20 w-20 items-center justify-center">
            <div className="absolute inset-0 animate-pulse rounded-full bg-primary/30 blur-xl" />
            <div className="relative flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-primary/40 to-primary/10 ring-1 ring-white/10 backdrop-blur-xl">
              <Crown className="h-9 w-9 text-primary drop-shadow-[0_0_18px_oklch(0.78_0.14_170/0.8)]" />
            </div>
          </div>

          <div className="relative">
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1">
              <Sparkles className="h-3 w-3 text-amber-400" />
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-400">
                ZenTrader Pro
              </span>
            </div>
            <h2 className="text-[22px] font-bold leading-tight tracking-tight">
              Trade smarter.
              <br />
              <span className="text-gradient">Master your edge.</span>
            </h2>
            <p className="mx-auto mt-2 max-w-[260px] text-[13px] leading-relaxed text-muted-foreground">
              Unlock unlimited trades, AI-powered analysis and the full ZenTrader toolkit.
            </p>
          </div>
        </div>

        {/* Mini highlights */}
        <div className="grid grid-cols-3 gap-2 px-6">
          <Pill icon={<TrendingUp className="h-3.5 w-3.5" />} label="Unlimited" />
          <Pill icon={<Sparkles className="h-3.5 w-3.5" />} label="AI Insights" />
          <Pill icon={<Crown className="h-3.5 w-3.5" />} label="Pro Tools" />
        </div>

        {/* CTAs */}
        <div className="space-y-2 px-6 pb-6 pt-5">
          <button
            onClick={handleSeePlans}
            className="group flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-primary to-accent py-3.5 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition active:scale-[0.98]"
          >
            See Pro plans
            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
          </button>
          <button
            onClick={() => setOpen(false)}
            className="w-full rounded-2xl py-2.5 text-[12px] font-medium text-muted-foreground transition hover:text-foreground"
          >
            Maybe later
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Pill({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-xl border border-white/5 bg-white/[0.025] px-2 py-2.5">
      <span className="text-primary">{icon}</span>
      <span className="text-[10px] font-semibold tracking-wide text-foreground/80">
        {label}
      </span>
    </div>
  );
}

export function openProTeaser() {
  window.dispatchEvent(new Event("zt:open-teaser"));
}
