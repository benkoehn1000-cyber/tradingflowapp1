import { useState } from "react";
import { Crown } from "lucide-react";
import { useSubscription } from "@/hooks/use-subscription";
import { PaywallModal } from "./PaywallModal";

export function UpgradeBanner() {
  const { data } = useSubscription();
  const [open, setOpen] = useState(false);
  if (data?.isPro) return null;

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-primary to-primary/70 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-primary-foreground glow active:scale-95"
      >
        <Crown className="h-3 w-3" />
        Upgrade to Pro
      </button>
      <PaywallModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
