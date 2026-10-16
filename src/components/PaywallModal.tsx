import { useEffect, useState } from "react";
import { useIapPrices } from "@/hooks/use-iap-prices";
import { useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  Check,
  Crown,
  Sparkles,
  Infinity as InfinityIcon,
  Camera,
  Brain,
  Wallet,
  Apple,
  Loader2,
} from "lucide-react";
import { subscribePaywall } from "@/hooks/use-subscription";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { SupportCreator } from "@/components/SupportCreator";

type Plan = "monthly" | "yearly";

const FEATURES = [
  { icon: InfinityIcon, label: "Unlimited trades per day" },
  { icon: Wallet, label: "Unlimited trading accounts" },
  { icon: Brain, label: "Advanced AI chart analysis" },
  { icon: Camera, label: "Unlimited screenshots & voice notes" },
  { icon: Sparkles, label: "Priority support & new features" },
];

export function PaywallModal() {
  const prices = useIapPrices();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>("generic");
  const [plan, setPlan] = useState<Plan>("yearly");
  const [loading, setLoading] = useState(false);
  const [purchased, setPurchased] = useState(false);

  useEffect(() => {
    return subscribePaywall((r) => {
      setReason(r);
      setOpen(true);
    });
  }, []);

  const headline =
    reason === "trades"
      ? "Daily trade limit reached"
      : reason === "accounts"
        ? "Account limit reached"
        : "Unlock the full journal";

  const sub =
    reason === "trades"
      ? "Free plan: 1 trade per day. Go Pro for unlimited."
      : reason === "accounts"
        ? "Free plan: 1 trading account. Go Pro for unlimited."
        : "Take your trading journal to the next level.";

  const handleApplePay = async () => {
    setLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Please sign in first");
        return;
      }
      const { initIap, isIapAvailable, purchasePlan } = await import("@/lib/iap");
      if (!isIapAvailable()) {
        toast.info("Available in the iOS app", {
          description: "Subscriptions are billed through your Apple ID inside the app.",
        });
        return;
      }
      await initIap(user.id);
      const res = await purchasePlan(plan);
      if (res.cancelled) return;
      if (!res.ok) {
        toast.error(res.error ?? "Purchase failed");
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["subscription"] });
      toast.success("Welcome to Pro! 🎉");
      setPurchased(true);
    } catch (e) {
      toast.error("Something went wrong", {
        description: e instanceof Error ? e.message : "Please try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async () => {
    setLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const { initIap, isIapAvailable, restorePurchases } = await import("@/lib/iap");
      if (!isIapAvailable()) {
        toast.info("Available in the iOS app");
        return;
      }
      await initIap(user.id);
      const res = await restorePurchases();
      if (res.ok) {
        await queryClient.invalidateQueries({ queryKey: ["subscription"] });
        toast.success("Subscription restored");
        setPurchased(true);
      } else {
        toast.error(res.error ?? "Nothing to restore");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Restore failed");
    } finally {
      setLoading(false);
    }
  };


  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="overflow-hidden border-white/10 bg-card p-0 sm:max-w-md">
        {purchased ? (
          <div className="max-h-[85vh] overflow-y-auto">
            <SupportCreator
              onDone={() => {
                setOpen(false);
                setTimeout(() => window.location.reload(), 300);
              }}
            />
          </div>
        ) : (
        <>
        {/* Decorative gradient header */}
        <div className="relative overflow-hidden bg-gradient-to-br from-primary/30 via-primary/10 to-transparent px-6 pt-7 pb-5">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,oklch(0.78_0.18_155/0.25),transparent_60%)]" />
          <div className="relative">
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1">
              <Crown className="h-3 w-3 text-amber-400" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                Pro
              </span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight">{headline}</h2>
            <p className="mt-1 text-[13px] text-muted-foreground">{sub}</p>
          </div>
        </div>

        {/* Features */}
        <div className="px-6 pt-5">
          <ul className="space-y-2.5">
            {FEATURES.map((f) => (
              <li key={f.label} className="flex items-center gap-3">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/15">
                  <f.icon className="h-3.5 w-3.5 text-primary" />
                </div>
                <span className="text-[13px] font-medium">{f.label}</span>
                <Check className="ml-auto h-4 w-4 text-success" />
              </li>
            ))}
          </ul>
        </div>

        {/* Plan toggle */}
        <div className="px-6 pt-5">
          <div className="grid grid-cols-2 gap-2">
            <PlanCard
              active={plan === "monthly"}
              onClick={() => setPlan("monthly")}
              label="Monthly"
              price={prices.monthly ?? "$14.99"}
              period="/ month"
            />
            <PlanCard
              active={plan === "yearly"}
              onClick={() => setPlan("yearly")}
              label="Yearly"
              price={prices.yearly ?? "$149.99"}
              period="/ year"
              badge="Save 17%"
            />
          </div>
        </div>

        {/* CTA — Apple Pay only */}
        <div className="px-6 pb-6 pt-5">
          <button
            onClick={handleApplePay}
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-4 text-sm font-bold text-black shadow-lg shadow-white/10 transition active:scale-[0.98] disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Apple className="h-4 w-4 fill-black" />
            )}
            {loading
              ? "Processing…"
              : `Subscribe with Apple · ${plan === "monthly" ? `${prices.monthly ?? "$14.99"}/mo` : `${prices.yearly ?? "$149.99"}/yr`}`}
          </button>
          <p className="mt-3 text-center text-[10px] text-muted-foreground">
            Billed through your Apple ID. Cancel anytime in Settings.
          </p>
          <button
            onClick={handleRestore}
            disabled={loading}
            className="mx-auto mt-2 block text-[10px] text-muted-foreground underline underline-offset-2 transition hover:text-foreground disabled:opacity-50"
          >
            Restore purchases
          </button>

        </div>
        </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function PlanCard({
  active,
  onClick,
  label,
  price,
  period,
  badge,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  price: string;
  period: string;
  badge?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`relative rounded-2xl border p-3 text-left transition ${
        active
          ? "border-primary bg-primary/10"
          : "border-white/10 bg-white/[0.02] hover:border-white/20"
      }`}
    >
      {badge && (
        <span className="absolute -top-2 right-2 rounded-full bg-success px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-success-foreground">
          {badge}
        </span>
      )}
      <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className="mt-1.5 text-xl font-bold tracking-tight">{price}</div>
      <div className="text-[11px] text-muted-foreground">{period}</div>
    </button>
  );
}
