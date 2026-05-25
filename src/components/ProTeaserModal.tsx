import { useEffect, useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Crown, Infinity, Brain, Wrench, ArrowRight } from "lucide-react";
import { openPaywall } from "@/hooks/use-subscription";

export function ProTeaserModal() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handler = () => setOpen(true);
    window.addEventListener("zt:open-teaser", handler);
    return () => window.removeEventListener("zt:open-teaser", handler);
  }, []);

  const handleOpenPaywall = () => {
    setOpen(false);
    setTimeout(() => openPaywall("generic"), 180);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="overflow-hidden border-white/10 bg-card p-0 shadow-2xl shadow-black/40 sm:max-w-[340px]">
        {/* Compact hero */}
        <div className="relative flex flex-col items-center px-5 pt-7 pb-4 text-center">
          {/* soft glow behind crown */}
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute top-2 left-1/2 h-32 w-32 -translate-x-1/2 rounded-full bg-primary/20 blur-2xl" />
          </div>

          {/* Crown badge */}
          <div className="relative mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/30 to-primary/5 ring-1 ring-white/10">
            <Crown className="h-7 w-7 text-primary drop-shadow-[0_0_12px_oklch(0.78_0.14_170/0.7)]" />
          </div>

          <h3 className="text-base font-bold tracking-tight">
            Unlock <span className="text-gradient">ZenTrader Pro</span>
          </h3>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            Upgrade for the full trading experience.
          </p>
        </div>

        {/* Mini feature pills */}
        <div className="flex flex-wrap justify-center gap-2 px-5">
          <Pill icon={<Infinity className="h-3 w-3" />} label="Unlimited Trades" />
          <Pill icon={<Brain className="h-3 w-3" />} label="AI Assistant" />
          <Pill icon={<Wrench className="h-3 w-3" />} label="More Tools" />
        </div>

        {/* CTAs */}
        <div className="flex items-center gap-2 px-5 pb-5 pt-4">
          <button
            onClick={() => setOpen(false)}
            className="rounded-xl px-3 py-2 text-[11px] font-medium text-muted-foreground transition hover:text-foreground"
          >
            Later
          </button>
          <button
            onClick={handleOpenPaywall}
            className="group ml-auto flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-primary to-accent px-4 py-2 text-[11px] font-bold text-primary-foreground shadow-lg shadow-primary/20 transition active:scale-[0.96]"
          >
            Upgrade
            <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" />
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Pill({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex items-center gap-1.5 rounded-lg border border-white/5 bg-white/[0.025] px-2.5 py-1.5">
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
