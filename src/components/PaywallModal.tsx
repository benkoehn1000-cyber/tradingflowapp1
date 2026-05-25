import { useState } from "react";
import { X, Check, Sparkles, Zap, Crown } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";

export type PaywallReason = "daily_limit" | "manual";

export function PaywallModal({
  open,
  onClose,
  reason = "manual",
}: {
  open: boolean;
  onClose: () => void;
  reason?: PaywallReason;
}) {
  const [plan, setPlan] = useState<"yearly" | "monthly">("yearly");
  const [loading, setLoading] = useState(false);
  const qc = useQueryClient();

  if (!open) return null;

  const handleUpgrade = async () => {
    setLoading(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Not authenticated");
      // Demo upgrade — flips the tier. Wire real payments later.
      const { error } = await supabase
        .from("profiles")
        .update({ subscription_tier: "pro" })
        .eq("id", userData.user.id);
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["subscription"] });
      toast.success("Welcome to Pro!");
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upgrade failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center">
      <div className="w-full max-w-md rounded-t-[2rem] sm:rounded-[2rem] bg-card border border-border/60 p-6 shadow-2xl animate-in slide-in-from-bottom duration-300">
        <div className="flex items-start justify-between">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-primary/60 glow">
            <Crown className="h-6 w-6 text-primary-foreground" />
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-muted-foreground active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h2 className="mt-4 text-2xl font-bold tracking-tight">Upgrade to Pro</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {reason === "daily_limit"
            ? "Free plan is limited to 1 trade per day. Go Pro for unlimited trades and full AI power."
            : "Unlock unlimited trades, full AI coach and advanced analytics."}
        </p>

        <ul className="mt-5 space-y-2.5">
          {[
            "Unlimited trades per day",
            "Unlimited AI chart analysis",
            "Full AI coach & memos",
            "Advanced stats & exports",
          ].map((f) => (
            <li key={f} className="flex items-center gap-2.5 text-sm">
              <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/20">
                <Check className="h-3 w-3 text-primary" strokeWidth={3} />
              </div>
              {f}
            </li>
          ))}
        </ul>

        <div className="mt-6 space-y-2.5">
          <PlanRow
            selected={plan === "yearly"}
            onClick={() => setPlan("yearly")}
            badge="SAVE 17%"
            title="Yearly"
            price="$99.99"
            sub="$8.33 / month · billed yearly"
            icon={<Sparkles className="h-4 w-4" />}
          />
          <PlanRow
            selected={plan === "monthly"}
            onClick={() => setPlan("monthly")}
            title="Monthly"
            price="$9.99"
            sub="billed monthly"
            icon={<Zap className="h-4 w-4" />}
          />
        </div>

        <button
          onClick={handleUpgrade}
          disabled={loading}
          className="mt-5 w-full rounded-2xl bg-primary py-4 text-sm font-semibold text-primary-foreground glow active:scale-[0.98] disabled:opacity-60"
        >
          {loading ? "Processing…" : `Upgrade — ${plan === "yearly" ? "$99.99/yr" : "$9.99/mo"}`}
        </button>
        <p className="mt-3 text-center text-[11px] text-muted-foreground">
          Cancel anytime. Renews automatically until cancelled.
        </p>
      </div>
    </div>
  );
}

function PlanRow({
  selected,
  onClick,
  title,
  price,
  sub,
  badge,
  icon,
}: {
  selected: boolean;
  onClick: () => void;
  title: string;
  price: string;
  sub: string;
  badge?: string;
  icon: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full rounded-2xl border p-4 text-left transition-all ${
        selected
          ? "border-primary bg-primary/10 ring-2 ring-primary/40"
          : "border-border/60 bg-secondary/40"
      }`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div
            className={`flex h-7 w-7 items-center justify-center rounded-lg ${
              selected ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"
            }`}
          >
            {icon}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">{title}</span>
              {badge && (
                <span className="rounded-full bg-success/20 px-2 py-0.5 text-[9px] font-bold text-success">
                  {badge}
                </span>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">{sub}</p>
          </div>
        </div>
        <span className="text-base font-bold tabular-nums">{price}</span>
      </div>
    </button>
  );
}
