import { useEffect, useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Check, Crown, Loader2, Sparkles, X, Infinity as InfinityIcon, Camera, Brain, Wallet } from "lucide-react";
import { subscribePaywall, useSubscription } from "@/hooks/use-subscription";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type Plan = "monthly" | "yearly";

const FEATURES = [
  { icon: InfinityIcon, label: "Unlimited trades per day" },
  { icon: Wallet, label: "Unlimited trading accounts" },
  { icon: Brain, label: "Advanced AI chart analysis" },
  { icon: Camera, label: "Unlimited screenshots & voice notes" },
  { icon: Sparkles, label: "Priority support & new features" },
];

export function PaywallModal() {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>("generic");
  const [plan, setPlan] = useState<Plan>("yearly");
  const [loading, setLoading] = useState(false);
  const { refresh } = useSubscription();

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

  const handleUpgrade = async () => {
    setLoading(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Not signed in");
      // Demo upgrade — wire to real payments later
      const { error } = await supabase
        .from("profiles")
        .update({ subscription_tier: "pro" })
        .eq("id", u.user.id);
      if (error) throw error;
      toast.success("Welcome to Pro! 🎉");
      refresh();
      setOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upgrade failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="overflow-hidden border-white/10 bg-card p-0 sm:max-w-md">
        {/* Decorative gradient header */}
        <div className="relative overflow-hidden bg-gradient-to-br from-primary/30 via-primary/10 to-transparent px-6 pt-7 pb-5">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,oklch(0.78_0.18_155/0.25),transparent_60%)]" />
          <button
            onClick={() => setOpen(false)}
            className="absolute right-4 top-4 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-black/30 text-muted-foreground transition hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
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
              price="$9.99"
              period="/ month"
            />
            <PlanCard
              active={plan === "yearly"}
              onClick={() => setPlan("yearly")}
              label="Yearly"
              price="$99.99"
              period="/ year"
              badge="Save 17%"
            />
          </div>
        </div>

        {/* CTA */}
        <div className="px-6 pb-6 pt-5">
          <button
            onClick={handleUpgrade}
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-4 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/30 transition active:scale-[0.98] disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Crown className="h-4 w-4" />
                Upgrade to Pro · {plan === "monthly" ? "$9.99/mo" : "$99.99/yr"}
              </>
            )}
          </button>
          <p className="mt-3 text-center text-[10px] text-muted-foreground">
            Cancel anytime. Auto-renews until cancelled.
          </p>
        </div>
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
