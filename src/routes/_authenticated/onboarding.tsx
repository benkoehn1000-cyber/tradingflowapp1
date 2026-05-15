import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ArrowRight, Check, Sparkles, Loader2, ChevronDown } from "lucide-react";

export const Route = createFileRoute("/_authenticated/onboarding")({ component: OnboardingPage });

type Step = {
  key: string;
  title: string;
  subtitle: string;
  multi: boolean;
  options: string[];
  initialVisible?: number;
};

// Wichtigste Optionen IMMER zuerst (Top 5–6 sichtbar, Rest hinter "Mehr anzeigen")
const STEPS: Step[] = [
  {
    key: "experience",
    title: "Wie lange tradest du schon?",
    subtitle: "Wir passen alles an dein Level an.",
    multi: false,
    options: ["Komplett neu", "< 6 Monate", "6–12 Monate", "1–3 Jahre", "3+ Jahre"],
  },
  {
    key: "markets",
    title: "Was tradest du?",
    subtitle: "Mehrfachauswahl möglich.",
    multi: true,
    options: ["Crypto", "Forex", "Indizes", "Aktien", "Futures", "Optionen", "Rohstoffe"],
    initialVisible: 5,
  },
  {
    key: "style",
    title: "Dein Trading-Stil?",
    subtitle: "Wie lange hältst du Trades?",
    multi: false,
    options: ["Scalping", "Day Trading", "Swing Trading", "Position Trading"],
  },
  {
    key: "weaknesses",
    title: "Was fällt dir am schwersten?",
    subtitle: "Ehrlich auswählen — nur du siehst das. Die AI hilft dir gezielt dabei.",
    multi: true,
    // Reihenfolge: am häufigsten / am wichtigsten zuerst
    options: [
      "Disziplin",
      "Risk-Management",
      "FOMO",
      "Revenge Trading",
      "Overtrading",
      "Geduld",
      "Zu früh raus",
      "Zu spät rein",
      "Kein klarer Plan",
      "Verluste akzeptieren",
      "Gewinne laufen lassen",
      "Emotionen kontrollieren",
    ],
    initialVisible: 6,
  },
  {
    key: "mindset",
    title: "Wie fühlst du dich nach einem Verlust?",
    subtitle: "Wähle, was am besten passt.",
    multi: false,
    options: [
      "Ich will sofort zurückholen",
      "Ich werde unsicher",
      "Ich pausiere kurz",
      "Bleibt mich kalt",
    ],
  },
  {
    key: "goal",
    title: "Dein Hauptziel?",
    subtitle: "Worauf willst du in den nächsten Monaten hinarbeiten?",
    multi: false,
    options: ["Konsistenz aufbauen", "Verluste reduzieren", "Disziplin verbessern", "Skalieren", "Vollzeit-Trader werden"],
  },
];

function OnboardingPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [finalizing, setFinalizing] = useState(false);
  const [revealCount, setRevealCount] = useState(0);
  const [phase, setPhase] = useState<"reveal" | "loading" | "done">("reveal");

  const current = STEPS[step];
  const selected = answers[current?.key] ?? [];
  const canNext = selected.length > 0;
  const isLast = step === STEPS.length - 1;

  const visibleLimit = expanded[current?.key] ? current.options.length : current.initialVisible ?? current.options.length;
  const visibleOptions = current.options.slice(0, visibleLimit);
  const hiddenCount = current.options.length - visibleLimit;

  // Alle ausgewählten flach in eine Liste für die Reveal-Animation
  const allPicked = STEPS.flatMap((s) => (answers[s.key] ?? []).map((v) => ({ key: s.key, value: v })));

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
    setPhase("reveal");
    setRevealCount(0);

    // Reveal jedes Item nacheinander
    const total = allPicked.length;
    for (let i = 1; i <= total; i++) {
      await new Promise((r) => setTimeout(r, 140));
      setRevealCount(i);
    }
    // kurz wirken lassen
    await new Promise((r) => setTimeout(r, 500));
    setPhase("loading");

    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Not authenticated");
      const { error } = await supabase
        .from("profiles")
        .update({ onboarding_completed: true, onboarding_data: answers })
        .eq("id", userData.user.id);
      if (error) throw error;
      await new Promise((r) => setTimeout(r, 1400));
      setPhase("done");
      await new Promise((r) => setTimeout(r, 900));
      navigate({ to: "/journal" });
    } catch (err) {
      setFinalizing(false);
      toast.error(err instanceof Error ? err.message : "Speichern fehlgeschlagen");
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }, [step]);

  if (finalizing) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-6 py-10 text-center">
        {/* Reveal-Liste */}
        <div className="mb-10 flex max-w-sm flex-wrap justify-center gap-2">
          {allPicked.slice(0, revealCount).map((p, i) => (
            <span
              key={`${p.key}-${p.value}-${i}`}
              className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-medium text-foreground animate-scale-in"
            >
              {p.value}
            </span>
          ))}
        </div>

        {/* Status-Icon */}
        <div className="relative mb-6">
          <div
            className={`absolute inset-0 rounded-full blur-2xl transition-all duration-500 ${
              phase === "done" ? "bg-emerald-500/40" : "bg-primary/30 animate-pulse"
            }`}
          />
          <div className="relative flex h-20 w-20 items-center justify-center rounded-full glass-strong">
            {phase === "reveal" && <Sparkles className="h-9 w-9 text-primary animate-pulse" />}
            {phase === "loading" && <Loader2 className="h-9 w-9 text-primary animate-spin" />}
            {phase === "done" && <Check className="h-10 w-10 text-emerald-400 animate-scale-in" strokeWidth={3} />}
          </div>
        </div>

        <h2 className="text-2xl font-bold tracking-tight animate-fade-in">
          {phase === "reveal" && "Deine Antworten"}
          {phase === "loading" && "Wir bauen TradeJourney für dich"}
          {phase === "done" && "Bereit."}
        </h2>
        <p className="mt-3 max-w-xs text-sm text-muted-foreground">
          {phase === "reveal" && "Wir analysieren alles, was du uns gesagt hast…"}
          {phase === "loading" && "Konfiguriere die AI auf dich…"}
          {phase === "done" && "Los geht's mit deinem ersten Trade."}
        </p>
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
        {visibleOptions.map((opt) => {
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

        {hiddenCount > 0 && (
          <button
            onClick={() => setExpanded((p) => ({ ...p, [current.key]: true }))}
            className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-border bg-transparent py-3 text-xs font-medium text-muted-foreground transition-all active:scale-[0.98]"
          >
            Mehr anzeigen ({hiddenCount}) <ChevronDown className="h-3.5 w-3.5" />
          </button>
        )}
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
