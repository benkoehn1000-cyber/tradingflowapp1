import { useEffect, useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Crown, Infinity as InfinityIcon, Brain, Wrench, ArrowRight } from "lucide-react";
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
      <DialogContent className="overflow-hidden border-white/10 bg-card p-0 shadow-2xl shadow-black/40 sm:max-w-[300px] rounded-3xl">
        {/* Compact hero */}
        <div className="relative flex flex-col items-center px-5 pt-5 pb-3 text-center">
          {/* soft glow behind crown */}
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute top-2 left-1/2 h-24 w-24 -translate-x-1/2 rounded-full bg-primary/20 blur-2xl" />
          </div>

          {/* Crown badge */}
          <div className="relative mb-2 flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/30 to-primary/5 ring-1 ring-white/10">
            <Crown className="h-5 w-5 text-primary drop-shadow-[0_0_12px_oklch(0.78_0.14_170/0.7)]" />
          </div>

          <h3 className="text-sm font-bold tracking-tight">
            Unlock <span className="text-gradient">ZenTrader Pro</span>
          </h3>
          <p className="mt-0.5 text-[10px] leading-relaxed text-muted-foreground">
            Upgrade for the full trading experience.
          </p>
        </div>

        {/* Mini feature pills */}
        <div className="flex flex-wrap justify-center gap-1.5 px-5">
          <Pill icon={<InfinityIcon className="h-2.5 w-2.5" />} label="Unlimited Trades" />
          <Pill icon={<Brain className="h-2.5 w-2.5" />} label="AI Assistant" />
          <Pill icon={<Wrench className="h-2.5 w-2.5" />} label="More Tools" />
        </div>

        {/* CTA */}
        <div className="px-5 pb-5 pt-3">
          <button
            onClick={handleOpenPaywall}
            className="group flex w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-primary to-accent px-4 py-3 text-xs font-bold text-primary-foreground shadow-lg shadow-primary/20 transition active:scale-[0.96]"
          >
            Upgrade
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Pill({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex items-center gap-1 rounded-lg border border-white/5 bg-white/[0.025] px-2 py-1">
      <span className="text-primary">{icon}</span>
      <span className="text-[9px] font-semibold tracking-wide text-foreground/80">{label}</span>
    </div>
  );
}

export function openProTeaser() {
  window.dispatchEvent(new Event("zt:open-teaser"));
}
