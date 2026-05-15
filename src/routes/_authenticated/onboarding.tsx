import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ArrowRight, Check, Sparkles, Loader2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/onboarding")({ component: OnboardingPage });

type Step = {
  key: string;
  title: string;
  subtitle: string;
  multi: boolean;
  options: string[];
};

const STEPS: Step[] = [
  {
    key: "experience",
    title: "Wie lange tradest du schon?",
    subtitle: "Ehrlich — wir passen alles an dein Level an.",
    multi: false,
    options: ["Komplett neu", "< 6 Monate", "6–12 Monate", "1–3 Jahre", "3+ Jahre"],
  },
  {
    key: "markets",
    title: "Welche Märkte tradest du?",
    subtitle: "Mehrfachauswahl möglich.",
    multi: true,
    options: ["Crypto", "Forex", "Aktien", "Indizes", "Futures", "Optionen"],
  },
  {
    key: "style",
    title: "Dein Trading-Stil?",
    subtitle: "Wie hältst du Trades typischerweise?",
    multi: false,
    options: ["Scalping", "Day Trading", "Swing Trading", "Position Trading"],
  },
  {
    key: "strategies",
    title: "Welche Strategien nutzt du?",
    subtitle: "Mehrfachauswahl möglich.",
    multi: true,
    options: [
      "ICT (Inner Circle Trader)",
      "SMC (Smart Money Concepts)",
      "Order Blocks",
      "Fair Value Gaps (FVG)",
      "Liquidity Grabs",
      "Break of Structure (BOS)",
      "Change of Character (CHoCH)",
      "Supply & Demand",
      "Support & Resistance",
      "Price Action",
      "Breakout",
      "Pullback",
      "Trendfolge",
      "Mean Reversion",
      "Scalping Setups",
      "Wyckoff",
      "Elliott Wave",
      "Fibonacci",
      "VWAP",
      "Moving Averages",
      "RSI / MACD",
      "News Trading",
      "Noch am Lernen",
    ],
  },
  {
    key: "weaknesses",
    title: "Deine größten Schwächen?",
    subtitle: "Nur du siehst das. Ehrlichkeit hilft der AI.",
    multi: true,
    options: ["FOMO", "Revenge Trading", "Zu früh raus", "Zu spät rein", "Kein Plan", "Overtrading", "Risk-Management", "Disziplin"],
  },
  {
    key: "goal",
    title: "Dein Hauptziel?",
    subtitle: "Worauf willst du in den nächsten Monaten hinarbeiten?",
    multi: false,
    options: ["Konsistenz aufbauen", "Verluste reduzieren", "Strategie finden", "Skalieren", "Vollzeit-Trader werden"],
  },
];

function OnboardingPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [finalizing, setFinalizing] = useState(false);
  const [finalizeMsg, setFinalizeMsg] = useState("Analysiere deine Antworten…");

  const current = STEPS[step];
  const selected = answers[current?.key] ?? [];
  const canNext = selected.length > 0;
  const isLast = step === STEPS.length - 1;

  const toggle = (opt: string) => {
    setAnswers((prev) => {
      const arr = prev[current.key] ?? [];
      if (current.multi) {
        return { ...prev, [current.key]: arr.includes(opt) ? arr.filter((x) => x !== opt) : [...arr, opt] };
      }
      return { ...prev, [current.key]: [opt] };
    });
  };

  const next = async () => {
    if (!canNext) return;
    if (!isLast) {
      setStep(step + 1);
      return;
    }
    setFinalizing(true);
    const msgs = [
      "Analysiere deine Antworten…",
      "Baue dein persönliches Setup…",
      "Konfiguriere die AI auf dich…",
      "Fast fertig…",
    ];
    let i = 0;
    const iv = setInterval(() => {
      i = (i + 1) % msgs.length;
      setFinalizeMsg(msgs[i]);
    }, 1200);
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Not authenticated");
      const { error } = await supabase
        .from("profiles")
        .update({ onboarding_completed: true, onboarding_data: answers })
        .eq("id", userData.user.id);
      if (error) throw error;
      // small delay for cinematic feel
      await new Promise((r) => setTimeout(r, 1800));
      navigate({ to: "/journal" });
    } catch (err) {
      clearInterval(iv);
      setFinalizing(false);
      toast.error(err instanceof Error ? err.message : "Speichern fehlgeschlagen");
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }, [step]);

  if (finalizing) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-8 text-center">
        <div className="relative mb-8">
          <div className="absolute inset-0 rounded-full bg-primary/30 blur-2xl animate-pulse" />
          <div className="relative flex h-20 w-20 items-center justify-center rounded-full glass-strong">
            <Sparkles className="h-9 w-9 text-primary animate-pulse" />
          </div>
        </div>
        <h2 className="text-2xl font-bold tracking-tight">Wir bauen TradeJourney für dich</h2>
        <p className="mt-3 text-sm text-muted-foreground transition-opacity">{finalizeMsg}</p>
        <div className="mt-8 flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
          Wird personalisiert
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col px-5 pt-14 pb-8">
      {/* Progress */}
      <div className="mb-8 flex items-center gap-1.5">
        {STEPS.map((_, i) => (
          <div
            key={i}
            className={`h-1 flex-1 rounded-full transition-all ${
              i < step ? "bg-primary" : i === step ? "bg-primary/60" : "bg-secondary"
            }`}
          />
        ))}
      </div>

      <p className="text-xs uppercase tracking-widest text-muted-foreground">
        Schritt {step + 1} von {STEPS.length}
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">{current.title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{current.subtitle}</p>

      <div className="mt-8 space-y-2.5">
        {current.options.map((opt) => {
          const active = selected.includes(opt);
          return (
            <button
              key={opt}
              onClick={() => toggle(opt)}
              className={`flex w-full items-center justify-between rounded-2xl border px-4 py-4 text-left text-sm font-medium transition-all active:scale-[0.98] ${
                active
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-border bg-secondary/40 text-muted-foreground"
              }`}
            >
              <span>{opt}</span>
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full border transition-all ${
                  active ? "border-primary bg-primary text-primary-foreground" : "border-border"
                }`}
              >
                {active && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-auto pt-8">
        <button
          onClick={next}
          disabled={!canNext}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-4 font-semibold text-primary-foreground glow active:scale-[0.98] disabled:opacity-40"
        >
          {isLast ? "Fertig" : "Weiter"}
          <ArrowRight className="h-4 w-4" />
        </button>
        {current.multi && (
          <p className="mt-3 text-center text-[11px] text-muted-foreground">Mehrfachauswahl möglich</p>
        )}
      </div>
    </div>
  );
}
