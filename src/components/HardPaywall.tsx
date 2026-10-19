import { useState } from "react";
import { useIapPrices } from "@/hooks/use-iap-prices";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { SupportCreator } from "@/components/SupportCreator";
import {
  ArrowRight,
  Brain,
  BarChart3,
  TrendingUp,
  ShieldCheck,
  Sparkles,
  Crown,
  LogOut,
  Bell,
} from "lucide-react";

type Props = {
  onSubscribed?: () => void | Promise<void>;
  showSignOut?: boolean;
  completeOnboardingOnSubscribe?: boolean;
};

export function HardPaywall({
  onSubscribed,
  showSignOut = true,
  completeOnboardingOnSubscribe = false,
}: Props) {
  const queryClient = useQueryClient();
  const prices = useIapPrices();
  const [plan, setPlan] = useState<"yearly" | "monthly">("yearly");
  const [loading, setLoading] = useState(false);
  const [purchased, setPurchased] = useState(false);

  const features = [
    { icon: Brain, text: "Unlimited AI trade analysis" },
    { icon: BarChart3, text: "Advanced journal & analytics" },
    { icon: TrendingUp, text: "Personalized coaching insights" },
    { icon: ShieldCheck, text: "Discipline & risk tracking" },
    { icon: Sparkles, text: "All future Pro features" },
    { icon: Bell, text: "Smart trade alerts" },
  ];

  const subscribe = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const { supabase } = await import("@/integrations/supabase/client");
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Please sign in first");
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
      if (!res.ok) throw new Error(res.error ?? "Purchase failed");
      if (completeOnboardingOnSubscribe) {
        await supabase.from("profiles").update({ onboarding_completed: true }).eq("id", user.id);
      }
      await queryClient.invalidateQueries({ queryKey: ["subscription"] });
      toast.success("Welcome to Trading Flow Pro");
      setPurchased(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Subscription failed");
    } finally {
      setLoading(false);
    }
  };

  const restore = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const { supabase } = await import("@/integrations/supabase/client");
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
      if (!res.ok) {
        toast.error(res.error ?? "Nothing to restore");
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["subscription"] });
      toast.success("Subscription restored");
      setPurchased(true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Restore failed");
    } finally {
      setLoading(false);
    }
  };


  const signOut = async () => {
    const { supabase } = await import("@/integrations/supabase/client");
    await supabase.auth.signOut();
    window.location.href = "/login";
  };

  if (purchased) {
    return <SupportCreator onDone={async () => { await onSubscribed?.(); }} />;
  }

  return (
    <div className="flex min-h-[calc(100dvh-env(safe-area-inset-top))] flex-col px-5 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="flex flex-col items-center text-center">
        <div className="relative mb-1.5">
          <div className="absolute inset-0 rounded-full bg-primary/25 blur-2xl" />
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-primary/30 bg-primary/10">
            <Crown className="h-4 w-4 text-primary" />
          </div>
        </div>
        <p className="text-[10px] uppercase tracking-[0.2em] text-primary">Trading Flow Pro</p>
        <h1 className="mt-1 text-lg font-bold tracking-tight">Unlock your full edge</h1>
        <p className="mt-0.5 max-w-xs text-xs text-muted-foreground">
          A subscription is required. Choose a plan to continue.
        </p>
      </div>

      <div className="relative mt-3 overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-b from-primary/10 via-secondary/30 to-secondary/10 p-2.5">
        <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-primary/20 blur-3xl" />
        <div className="relative mb-1.5 flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">Everything included</span>
          <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[9px] font-bold text-primary">PRO</span>
        </div>
        <ul className="relative grid grid-cols-2 gap-x-2 gap-y-1.5">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <li key={f.text} className="flex min-w-0 items-center gap-2">
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary ring-1 ring-primary/25">
                  <Icon className="h-3 w-3" />
                </div>
                <span className="text-[11px] font-medium leading-tight text-foreground">{f.text}</span>
              </li>
            );
          })}
        </ul>
      </div>


      <div className="mt-3 space-y-1.5">
        <button
          onClick={() => setPlan("yearly")}
          className={`relative w-full rounded-xl border p-2.5 text-left transition-all active:scale-[0.99] ${
            plan === "yearly" ? "border-primary bg-primary/10" : "border-border bg-secondary/30"
          }`}
        >
          <div className="absolute -top-2 right-3 rounded-full bg-primary px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-primary-foreground">
            Save 17%
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-foreground">Yearly</p>
              <p className="text-[11px] text-muted-foreground">{prices.yearly ? `${prices.yearly} / year` : "$149.99 / year · $12.50 / mo"}</p>
            </div>
            <div className="text-right">
              <p className="text-base font-bold text-foreground">{prices.yearly ?? "$149.99"}</p>
              <p className="text-[10px] text-muted-foreground">per year</p>
            </div>
          </div>
        </button>

        <button
          onClick={() => setPlan("monthly")}
          className={`w-full rounded-xl border p-2.5 text-left transition-all active:scale-[0.99] ${
            plan === "monthly" ? "border-primary bg-primary/10" : "border-border bg-secondary/30"
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-foreground">Monthly</p>
              <p className="text-[11px] text-muted-foreground">Flexible, cancel anytime</p>
            </div>
            <div className="text-right">
              <p className="text-base font-bold text-foreground">{prices.monthly ?? "$14.99"}</p>
              <p className="text-[10px] text-muted-foreground">per month</p>
            </div>
          </div>
        </button>
      </div>

      <div className="mt-auto pt-2.5">
        <button
          onClick={subscribe}
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 font-semibold text-primary-foreground glow transition-all active:scale-[0.98] disabled:opacity-60"
        >
          {loading
            ? "Processing…"
            : plan === "yearly"
              ? `Continue · ${prices.yearly ?? "$149.99"} / year`
              : `Continue · ${prices.monthly ?? "$14.99"} / month`}
          <ArrowRight className="h-4 w-4" />
        </button>
        <p className="mt-1.5 text-center text-[10px] text-muted-foreground">
          Billed in USD. Cancel anytime from settings.
        </p>
        <button
          onClick={restore}
          disabled={loading}
          className="mx-auto mt-1 block text-[10px] text-muted-foreground underline underline-offset-2 transition-all hover:text-foreground disabled:opacity-50"
        >
          Restore purchases
        </button>
        {showSignOut && (
          <button
            onClick={signOut}
            className="mx-auto mt-1.5 flex items-center gap-1.5 pb-1 text-[10px] text-muted-foreground transition-all hover:text-foreground"
          >
            <LogOut className="h-3 w-3" />
            Sign out
          </button>
        )}
      </div>
    </div>
  );
}
