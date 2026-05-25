import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ArrowRight, Check, Sparkles, Loader2, ChevronDown, Target } from "lucide-react";

export const Route = createFileRoute("/_authenticated/onboarding")({ component: OnboardingPage });

type Step = {
  key: string;
  title: string;
  subtitle: string;
  multi: boolean;
  options: string[];
  initialVisible?: number;
};

const STEPS: Step[] = [
  {
    key: "markets",
    title: "What do you trade?",
    subtitle: "Multiple selection allowed.",
    multi: true,
    options: ["Stocks", "Forex", "Crypto", "Options", "Indices", "Futures", "Commodities"],
    initialVisible: 5,
  },
  {
    key: "problem",
    title: "What's your biggest problem in trading?",
    subtitle: "Be honest — only you can see this.",
    multi: false,
    options: [
      "Discipline",
      "Risk Management",
      "FOMO",
      "Revenge Trading",
      "Overtrading",
      "Patience",
      "Exiting too early",
      "No clear plan",
      "Controlling emotions",
    ],
    initialVisible: 6,
  },
  {
    key: "goal3m",
    title: "What do you want to achieve in the next 3 months?",
    subtitle: "Pick your main focus.",
    multi: false,
    options: [
      "Build consistency",
      "Reduce losses",
      "Improve discipline",
      "Grow my account",
      "Become a full-time trader",
    ],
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

  // Goal-Step state
  const [goalText, setGoalText] = useState("");
  const [goalDays, setGoalDays] = useState<number>(30);

  const isGoalStep = step === STEPS.length;
  const current = STEPS[step];
  const selected = !isGoalStep && current ? (answers[current.key] ?? []) : [];
  const canNext = isGoalStep ? goalText.trim().length > 2 && goalDays > 0 : selected.length > 0;
  const isLast = isGoalStep;

  const visibleLimit = !isGoalStep && current
    ? (expanded[current.key] ? current.options.length : current.initialVisible ?? current.options.length)
    : 0;
  const visibleOptions = !isGoalStep && current ? current.options.slice(0, visibleLimit) : [];
  const hiddenCount = !isGoalStep && current ? current.options.length - visibleLimit : 0;

  const allPicked = STEPS.flatMap((s) => (answers[s.key] ?? []).map((v) => ({ key: s.key, value: v })));

  const toggle = (opt: string) => {
    if (!current) return;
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

    const reveal = [...allPicked, { key: "goal", value: `${goalText} · ${goalDays}d` }];
    for (let i = 1; i <= reveal.length; i++) {
      await new Promise((r) => setTimeout(r, 140));
      setRevealCount(i);
    }
    await new Promise((r) => setTimeout(r, 500));
    setPhase("loading");

    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Not authenticated");
      const uid = userData.user.id;

      const { error: pErr } = await supabase
        .from("profiles")
        .update({ onboarding_completed: true, onboarding_data: answers })
        .eq("id", uid);
      if (pErr) throw pErr;

      const { error: gErr } = await supabase
        .from("goals")
        .update({
          custom_goal_text: goalText.trim(),
          custom_goal_days: goalDays,
          custom_goal_started_at: new Date().toISOString(),
        })
        .eq("user_id", uid);
      if (gErr) throw gErr;

      await new Promise((r) => setTimeout(r, 1200));
      setPhase("done");
      await new Promise((r) => setTimeout(r, 900));
      navigate({ to: "/journal" });
    } catch (err) {
      setFinalizing(false);
      toast.error(err instanceof Error ? err.message : "Save failed");
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }, [step]);

  const totalSteps = STEPS.length + 1;

  if (finalizing) {
    const reveal = [...allPicked, { key: "goal", value: `${goalText} · ${goalDays}d` }];
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-6 py-10 text-center">
        <div className="mb-10 flex max-w-sm flex-wrap justify-center gap-2">
          {reveal.slice(0, revealCount).map((p, i) => (
            <span
              key={`${p.key}-${i}`}
              className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-medium text-foreground animate-scale-in"
            >
              {p.value}
            </span>
          ))}
        </div>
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
          {phase === "reveal" && "Your answers"}
          {phase === "loading" && "We're building TradeJourney for you"}
          {phase === "done" && "Ready."}
        </h2>
        <p className="mt-3 max-w-xs text-sm text-muted-foreground">
          {phase === "reveal" && "Analyzing everything you told us…"}
          {phase === "loading" && "Configuring the AI for you…"}
          {phase === "done" && "Let's start with your first trade."}
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col px-5 pt-14 pb-8">
      <div className="mb-8 flex items-center gap-1.5">
        {Array.from({ length: totalSteps }).map((_, i) => (
          <div
            key={i}
            className={`h-1 flex-1 rounded-full transition-all ${
              i < step ? "bg-primary" : i === step ? "bg-primary/60" : "bg-secondary"
            }`}
          />
        ))}
      </div>

      <p className="text-xs uppercase tracking-widest text-muted-foreground">
        Step {step + 1} of {totalSteps}
      </p>

      {isGoalStep ? (
        <>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">Set your first goal</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Define one concrete goal and a timeframe. You'll see it on your Goals page.
          </p>

          <div className="mt-8 space-y-5">
            <div>
              <label className="mb-2 block text-xs uppercase tracking-wider text-muted-foreground">
                Your goal
              </label>
              <div className="relative">
                <Target className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={goalText}
                  onChange={(e) => setGoalText(e.target.value)}
                  placeholder="e.g. Stay disciplined and follow my plan"
                  className="w-full rounded-2xl border border-border bg-secondary/40 py-4 pl-11 pr-4 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs uppercase tracking-wider text-muted-foreground">
                Timeframe
              </label>
              <div className="grid grid-cols-4 gap-2">
                {[7, 14, 30, 60, 90].map((d) => (
                  <button
                    key={d}
                    onClick={() => setGoalDays(d)}
                    className={`rounded-2xl border px-3 py-3 text-sm font-medium transition-all active:scale-[0.98] ${
                      goalDays === d
                        ? "border-primary bg-primary/10 text-foreground"
                        : "border-border bg-secondary/40 text-muted-foreground"
                    }`}
                  >
                    {d}d
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={goalDays}
                  onChange={(e) => setGoalDays(Math.max(1, Math.min(365, Number(e.target.value) || 1)))}
                  className="col-span-4 rounded-2xl border border-border bg-secondary/40 px-4 py-3 text-center text-sm focus:border-primary focus:outline-none"
                />
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                Pick a preset or enter custom days (1–365).
              </p>
            </div>
          </div>
        </>
      ) : (
        <>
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
                Show more ({hiddenCount}) <ChevronDown className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </>
      )}

      <div className="mt-auto pt-8">
        <button
          onClick={next}
          disabled={!canNext}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-4 font-semibold text-primary-foreground glow active:scale-[0.98] disabled:opacity-40"
        >
          {isLast ? "Done" : "Next"}
          <ArrowRight className="h-4 w-4" />
        </button>
        {!isGoalStep && current?.multi && (
          <p className="mt-3 text-center text-[11px] text-muted-foreground">Multiple selection allowed</p>
        )}
      </div>
    </div>
  );
}
