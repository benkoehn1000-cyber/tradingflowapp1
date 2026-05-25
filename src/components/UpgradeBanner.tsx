import { Crown, Sparkles, ArrowRight } from "lucide-react";
import { openPaywall, useSubscription } from "@/hooks/use-subscription";

export function UpgradeBanner() {
  const { isPro, loading } = useSubscription();
  if (loading) return null;

  if (isPro) {
    return (
      <div className="sticky top-0 z-30 border-b border-amber-400/20 bg-gradient-to-r from-amber-500/10 via-yellow-400/10 to-amber-500/10 px-4 py-2 backdrop-blur-xl">
        <div className="mx-auto flex max-w-md items-center justify-center gap-2 lg:max-w-xl">
          <Crown className="h-3.5 w-3.5 text-amber-400" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
            Pro member
          </span>
        </div>
      </div>
    );
  }

  return (
    <button
      onClick={() => openPaywall("generic")}
      className="sticky top-0 z-30 block w-full border-b border-primary/20 bg-gradient-to-r from-primary/15 via-primary/10 to-primary/15 px-4 py-2.5 backdrop-blur-xl transition active:scale-[0.99]"
    >
      <div className="mx-auto flex max-w-md items-center justify-between gap-3 lg:max-w-xl">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/20">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
          </div>
          <span className="truncate text-[12px] font-semibold text-foreground">
            Upgrade for unlimited trades & more features
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-primary-foreground">
          Pro <ArrowRight className="h-3 w-3" />
        </div>
      </div>
    </button>
  );
}
