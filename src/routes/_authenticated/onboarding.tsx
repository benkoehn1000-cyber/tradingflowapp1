import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  Target,
  Brain,
  LineChart,
  ShieldCheck,
  Sparkles,
  Zap,
  TrendingUp,
  BarChart3,
  Crown,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/onboarding")({ component: OnboardingPage });

type Question = {
  key: string;
  section: string;
  sectionLabel: string;
  title: string;
  subtitle?: string;
  multi: boolean;
  options: string[];
};

const QUESTIONS: Question[] = [
  // Section 1 — Basic Setup
  {
    key: "experience",
    section: "1",
    sectionLabel: "Basic Setup",
    title: "How long have you been trading?",
    multi: true,
    options: ["I'm completely new", "Less than 6 months", "6–24 months", "2+ years"],
  },
  {
    key: "markets",
    section: "1",
    sectionLabel: "Basic Setup",
    title: "What markets are you interested in?",
    subtitle: "Pick one or several.",
    multi: true,
    options: ["Stocks", "Crypto", "Forex", "Indices", "Commodities", "Multiple markets"],
  },
  // Section 2 — Pain Point Discovery
  {
    key: "biggest_challenge",
    section: "2",
    sectionLabel: "Pain Points",
    title: "What is your biggest challenge in trading right now?",
    multi: true,
    options: [
      "I lose money consistently",
      "I don't have a clear strategy",
      "I struggle with emotions",
      "I overtrade",
      "I can't stay consistent",
    ],
  },
  {
    key: "frequent_mistake",
    section: "2",
    sectionLabel: "Pain Points",
    title: "Which mistake happens most often to you?",
    multi: true,
    options: [
      "Entering too early",
      "Exiting too early",
      "Holding losers too long",
      "Revenge trading",
      "Trading without plan",
    ],
  },
  {
    key: "discipline",
    section: "2",
    sectionLabel: "Pain Points",
    title: "How disciplined are you with your trading rules?",
    multi: true,
    options: ["I rarely follow them", "I break them often", "Sometimes", "Mostly yes", "Always"],
  },
  {
    key: "after_loss",
    section: "2",
    sectionLabel: "Pain Points",
    title: "What usually happens after a losing trade?",
    multi: true,
    options: [
      "I get emotional and trade again",
      "I try to recover losses immediately",
      "I stop trading for the day",
      "I analyze my mistake",
      "I stay calm",
    ],
  },
  // Section 4 — Self identification (Section 3 = goal step rendered separately)
  {
    key: "identity",
    section: "4",
    sectionLabel: "Who You Are",
    title: "Which trader do you want to become?",
    subtitle: "Choose the identity that fits you most.",
    multi: true,
    options: [
      "The disciplined professional",
      "The patient strategist",
      "The calm risk-manager",
      "The consistent grinder",
      "The full-time trader",
    ],
  },
];

// Layout: [0..Q-1]=Questions, [Q]=Goal (Section 3). Account creation now happens on first dashboard visit.
const GOAL_STEP = QUESTIONS.length;
const TOTAL_STEPS = QUESTIONS.length + 1;

type BuildStep = { label: string; icon: React.ComponentType<{ className?: string }>; ms: number };

const BUILD_STEPS: BuildStep[] = [
  { label: "Analyzing your answers", icon: Brain, ms: 1800 },
  { label: "Identifying your trader profile", icon: Target, ms: 1700 },
  { label: "Calibrating risk preferences", icon: ShieldCheck, ms: 1600 },
  { label: "Configuring your AI coach", icon: Sparkles, ms: 1900 },
  { label: "Preparing your journal", icon: LineChart, ms: 1500 },
  { label: "Finalizing Trading Flow", icon: Zap, ms: 1500 },
];

function OnboardingPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [finalizing, setFinalizing] = useState(false);
  const [buildIndex, setBuildIndex] = useState(0);
  const [buildDone, setBuildDone] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);
  const [plan, setPlan] = useState<"yearly" | "monthly">("yearly");
  const [subscribing, setSubscribing] = useState(false);

  // Goal
  const [goalText, setGoalText] = useState("");
  const [goalDays, setGoalDays] = useState(30);

  const isGoalStep = step === GOAL_STEP;
  const current = !isGoalStep ? QUESTIONS[step] : null;
  const selected = current ? answers[current.key] ?? [] : [];

  const canNext = isGoalStep
    ? goalText.trim().length > 2 && goalDays > 0
    : selected.length > 0;
  const isLast = isGoalStep;

  const sectionInfo = isGoalStep
    ? { num: "3", label: "Your Goal" }
    : { num: current!.section, label: current!.sectionLabel };

  const toggle = (opt: string) => {
    if (!current) return;
    setAnswers((prev) => {
      const arr = prev[current.key] ?? [];
      if (current.multi) {
        return {
          ...prev,
          [current.key]: arr.includes(opt) ? arr.filter((x) => x !== opt) : [...arr, opt],
        };
      }
      return { ...prev, [current.key]: [opt] };
    });
  };

  const runBuild = async () => {
    for (let i = 0; i < BUILD_STEPS.length; i++) {
      setBuildIndex(i);
      await new Promise((r) => setTimeout(r, BUILD_STEPS[i].ms));
    }
    setBuildDone(true);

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
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    }

    await new Promise((r) => setTimeout(r, 800));
    setShowPaywall(true);
  };

  const next = async () => {
    if (!canNext) return;
    if (!isLast) {
      setDirection(1);
      setStep(step + 1);
      return;
    }
    setFinalizing(true);
    runBuild();
  };

  const back = () => {
    if (step === 0) return;
    setDirection(-1);
    setStep(step - 1);
  };

  const subscribe = async () => {
    setSubscribing(true);
    await new Promise((r) => setTimeout(r, 700));
    navigate({ to: "/dashboard" });
  };

  useEffect(() => {
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }, [step]);

  if (showPaywall) {
    return <Paywall plan={plan} setPlan={setPlan} onSubscribe={subscribe} loading={subscribing} />;
  }

  if (finalizing) {
    const total = BUILD_STEPS.length;
    const progress = buildDone ? 100 : Math.round(((buildIndex + 0.5) / total) * 100);
    const ActiveIcon = BUILD_STEPS[buildIndex].icon;
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-8 py-12">
        <div className="w-full max-w-sm">
          {/* Hero icon */}
          <div className="mb-12 flex justify-center">
            <div className="relative">
              <div className="absolute inset-0 rounded-full bg-primary/20 blur-3xl" />
              <div className="relative flex h-24 w-24 items-center justify-center rounded-3xl border border-border/60 bg-secondary/40 backdrop-blur">
                <ActiveIcon className="h-10 w-10 text-primary transition-all duration-700" />
              </div>
            </div>
          </div>

          {/* Title */}
          <div className="text-center">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
              Building Trading Flow
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight">
              Crafting your experience
            </h2>
            <p className="mt-3 text-sm text-muted-foreground">
              Take a breath. We're setting everything up for you.
            </p>
          </div>

          {/* Progress bar */}
          <div className="mt-10">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary to-primary/60 transition-all duration-700 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="mt-2 flex justify-between text-[11px] text-muted-foreground">
              <span>{progress}%</span>
              <span>
                Step {Math.min(buildIndex + 1, total)} of {total}
              </span>
            </div>
          </div>

          {/* Step list */}
          <div className="mt-10 space-y-3">
            {BUILD_STEPS.map((s, i) => {
              const Icon = s.icon;
              const state =
                i < buildIndex || buildDone ? "done" : i === buildIndex ? "active" : "pending";
              return (
                <div
                  key={s.label}
                  className={`flex items-center gap-3 rounded-2xl border px-4 py-3 transition-all duration-500 ${
                    state === "active"
                      ? "border-primary/40 bg-primary/5"
                      : state === "done"
                        ? "border-border/60 bg-secondary/30"
                        : "border-border/40 bg-transparent opacity-50"
                  }`}
                >
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full ${
                      state === "done"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : state === "active"
                          ? "bg-primary/15 text-primary"
                          : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    {state === "done" ? (
                      <Check className="h-4 w-4" strokeWidth={3} />
                    ) : (
                      <Icon className={`h-4 w-4 ${state === "active" ? "animate-pulse" : ""}`} />
                    )}
                  </div>
                  <span
                    className={`text-sm ${
                      state === "active"
                        ? "font-semibold text-foreground"
                        : state === "done"
                          ? "text-foreground/80"
                          : "text-muted-foreground"
                    }`}
                  >
                    {s.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }


  return (
    <div className="flex min-h-screen flex-col px-5 pt-12 pb-8">
      {/* Top bar: back + progress */}
      <div className="flex items-center gap-3">
        <button
          onClick={back}
          disabled={step === 0}
          aria-label="Back"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border/60 bg-secondary/40 text-muted-foreground transition-all active:scale-95 disabled:opacity-30"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="flex flex-1 items-center gap-1">
          {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full transition-all duration-500 ${
                i < step
                  ? "bg-primary"
                  : i === step
                    ? "bg-primary/70"
                    : "bg-secondary"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Section badge */}
      <div className="mt-7 flex items-center gap-2">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/15 text-[11px] font-bold text-primary">
          {sectionInfo.num}
        </span>
        <p className="text-xs uppercase tracking-widest text-muted-foreground">
          {sectionInfo.label}
        </p>
      </div>

      {/* Animated step content */}
      <div
        key={step}
        className={direction === 1 ? "animate-fade-in" : "animate-fade-in"}
      >
        {isGoalStep ? (
          <>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">Set your first goal</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              One concrete goal and a timeframe. You'll see it on your Goals page.
            </p>

            <div className="mt-8 space-y-5">
              <Field label="Your goal">
                <div className="relative">
                  <Target className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={goalText}
                    onChange={(e) => setGoalText(e.target.value)}
                    placeholder="e.g. Stay disciplined and follow my plan"
                    className="w-full rounded-2xl border border-border bg-secondary/40 py-4 pl-11 pr-4 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                  />
                </div>
              </Field>

              <Field label="Timeframe (days)">
                <div className="relative">
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={goalDays}
                    onChange={(e) =>
                      setGoalDays(Math.max(1, Math.min(365, Number(e.target.value) || 1)))
                    }
                    placeholder="30"
                    className="w-full rounded-2xl border border-border bg-secondary/40 py-4 pl-4 pr-16 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                  />
                  <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">
                    days
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {[
                    { label: "1 week", days: 7 },
                    { label: "2 weeks", days: 14 },
                    { label: "1 month", days: 30 },
                    { label: "3 months", days: 90 },
                  ].map((preset) => (
                    <button
                      key={preset.days}
                      onClick={() => setGoalDays(preset.days)}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all active:scale-[0.96] ${
                        goalDays === preset.days
                          ? "border-primary bg-primary/10 text-foreground"
                          : "border-border bg-secondary/40 text-muted-foreground"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </Field>
            </div>
          </>
        ) : current ? (
          <>
            <h1 className="mt-2 text-[26px] font-bold leading-tight tracking-tight">
              {current.title}
            </h1>
            {current.subtitle && (
              <p className="mt-2 text-sm text-muted-foreground">{current.subtitle}</p>
            )}

            <div className="mt-7 space-y-2.5">
              {current.options.map((opt, i) => {
                const active = selected.includes(opt);
                return (
                  <button
                    key={opt}
                    onClick={() => toggle(opt)}
                    style={{ animationDelay: `${i * 40}ms` }}
                    className={`flex w-full animate-fade-in items-center justify-between rounded-2xl border px-4 py-4 text-left text-sm font-medium transition-all active:scale-[0.98] ${
                      active
                        ? "border-primary bg-primary/10 text-foreground"
                        : "border-border bg-secondary/40 text-muted-foreground"
                    }`}
                  >
                    <span>{opt}</span>
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full border transition-all ${
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border"
                      }`}
                    >
                      {active && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        ) : null}
      </div>

      <div className="mt-auto pt-8">
        <button
          onClick={next}
          disabled={!canNext}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-4 font-semibold text-primary-foreground glow transition-all active:scale-[0.98] disabled:opacity-40"
        >
          {isLast ? "Finish" : "Continue"}
          <ArrowRight className="h-4 w-4" />
        </button>
        {current && (
          <p className="mt-3 text-center text-[11px] text-muted-foreground">
            Multiple selection allowed
          </p>
        )}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-2 block text-xs uppercase tracking-wider text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  );
}

function Paywall({
  plan,
  setPlan,
  onSubscribe,
  loading,
}: {
  plan: "yearly" | "monthly";
  setPlan: (p: "yearly" | "monthly") => void;
  onSubscribe: () => void;
  loading: boolean;
}) {
  const features = [
    { icon: Brain, text: "Unlimited AI trade analysis" },
    { icon: BarChart3, text: "Advanced journal & analytics" },
    { icon: TrendingUp, text: "Personalized coaching insights" },
    { icon: ShieldCheck, text: "Discipline & risk tracking" },
    { icon: Sparkles, text: "All future Pro features" },
  ];

  return (
    <div className="flex min-h-screen flex-col px-6 pt-12 pb-8">
      <div className="flex flex-col items-center text-center">
        <div className="relative mb-6">
          <div className="absolute inset-0 rounded-full bg-primary/25 blur-2xl" />
          <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10">
            <Crown className="h-7 w-7 text-primary" />
          </div>
        </div>
        <p className="text-xs uppercase tracking-[0.2em] text-primary">Trading Flow Pro</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight">
          Unlock your full edge
        </h1>
        <p className="mt-3 max-w-xs text-sm text-muted-foreground">
          Your AI coach, journal and analytics — built around the profile you just created.
        </p>
      </div>

      {/* Features */}
      <div className="mt-8 space-y-2.5">
        {features.map((f) => {
          const Icon = f.icon;
          return (
            <div
              key={f.text}
              className="flex items-center gap-3 rounded-2xl border border-border/60 bg-secondary/30 px-4 py-3"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 text-primary">
                <Icon className="h-4 w-4" />
              </div>
              <span className="text-sm text-foreground">{f.text}</span>
            </div>
          );
        })}
      </div>

      {/* Plan selector */}
      <div className="mt-8 space-y-3">
        <button
          onClick={() => setPlan("yearly")}
          className={`relative w-full rounded-2xl border p-4 text-left transition-all active:scale-[0.99] ${
            plan === "yearly"
              ? "border-primary bg-primary/10"
              : "border-border bg-secondary/30"
          }`}
        >
          <div className="absolute -top-2 right-4 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary-foreground">
            Save 17%
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-foreground">Yearly</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                $49.99 / year · $4.17 / mo
              </p>
            </div>
            <div className="text-right">
              <p className="text-lg font-bold text-foreground">$49.99</p>
              <p className="text-[11px] text-muted-foreground">per year</p>
            </div>
          </div>
        </button>

        <button
          onClick={() => setPlan("monthly")}
          className={`w-full rounded-2xl border p-4 text-left transition-all active:scale-[0.99] ${
            plan === "monthly"
              ? "border-primary bg-primary/10"
              : "border-border bg-secondary/30"
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-foreground">Monthly</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Flexible, cancel anytime</p>
            </div>
            <div className="text-right">
              <p className="text-lg font-bold text-foreground">$4.99</p>
              <p className="text-[11px] text-muted-foreground">per month</p>
            </div>
          </div>
        </button>
      </div>

      <div className="mt-auto pt-8">
        <button
          onClick={onSubscribe}
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-4 font-semibold text-primary-foreground glow transition-all active:scale-[0.98] disabled:opacity-60"
        >
          {loading
            ? "Processing…"
            : plan === "yearly"
              ? "Continue · $49.99 / year"
              : "Continue · $4.99 / month"}
          <ArrowRight className="h-4 w-4" />
        </button>
        <p className="mt-3 text-center text-[11px] text-muted-foreground">
          Billed in USD. Cancel anytime from settings.
        </p>
      </div>
    </div>
  );
}

