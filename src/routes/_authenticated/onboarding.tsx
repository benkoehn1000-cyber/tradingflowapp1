import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  Sparkles,
  Loader2,
  Target,
  User,
  Wallet,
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
    multi: false,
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
    multi: false,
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
    multi: false,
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
    multi: false,
    options: ["I rarely follow them", "I break them often", "Sometimes", "Mostly yes", "Always"],
  },
  {
    key: "after_loss",
    section: "2",
    sectionLabel: "Pain Points",
    title: "What usually happens after a losing trade?",
    multi: false,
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
    multi: false,
    options: [
      "The disciplined professional",
      "The patient strategist",
      "The calm risk-manager",
      "The consistent grinder",
      "The full-time trader",
    ],
  },
];

const CURRENCIES = ["EUR", "USD", "GBP", "CHF", "JPY"];

// Layout: [0]=Account, [1..Q]=Questions, [Q+1]=Goal (Section 3)
const ACCOUNT_STEP = 0;
const Q_OFFSET = 1;
const GOAL_STEP = QUESTIONS.length + 1;
const TOTAL_STEPS = QUESTIONS.length + 2;

function OnboardingPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [finalizing, setFinalizing] = useState(false);
  const [revealCount, setRevealCount] = useState(0);
  const [phase, setPhase] = useState<"reveal" | "loading" | "done">("reveal");

  // Account
  const [accountName, setAccountName] = useState("");
  const [balance, setBalance] = useState("");
  const [currency, setCurrency] = useState("EUR");

  // Goal
  const [goalText, setGoalText] = useState("");
  const [goalDays, setGoalDays] = useState(30);

  const isAccountStep = step === ACCOUNT_STEP;
  const isGoalStep = step === GOAL_STEP;
  const qIndex = step - Q_OFFSET;
  const current = !isAccountStep && !isGoalStep ? QUESTIONS[qIndex] : null;
  const selected = current ? answers[current.key] ?? [] : [];

  const balanceNum = Number(balance);
  const accountValid =
    accountName.trim().length >= 2 &&
    balance.trim().length > 0 &&
    !Number.isNaN(balanceNum) &&
    balanceNum >= 0;

  const canNext = isAccountStep
    ? accountValid
    : isGoalStep
      ? goalText.trim().length > 2 && goalDays > 0
      : selected.length > 0;
  const isLast = isGoalStep;

  // Section metadata for the current step
  const sectionInfo = isAccountStep
    ? { num: "0", label: "Your Account" }
    : isGoalStep
      ? { num: "3", label: "Your Goal" }
      : { num: current!.section, label: current!.sectionLabel };

  const allPicked = QUESTIONS.flatMap((q) =>
    (answers[q.key] ?? []).map((v) => ({ key: q.key, value: v })),
  );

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
    // auto-advance for single-choice (small delay for feedback)
    if (!current.multi) {
      window.setTimeout(() => {
        setDirection(1);
        setStep((s) => Math.min(s + 1, GOAL_STEP));
      }, 220);
    }
  };

  const next = async () => {
    if (!canNext) return;
    if (!isLast) {
      setDirection(1);
      setStep(step + 1);
      return;
    }
    setFinalizing(true);
    setPhase("reveal");
    setRevealCount(0);

    const reveal = [
      { key: "account", value: `${accountName} · ${balanceNum.toLocaleString()} ${currency}` },
      ...allPicked,
      { key: "goal", value: `${goalText} · ${goalDays}d` },
    ];
    for (let i = 1; i <= reveal.length; i++) {
      await new Promise((r) => setTimeout(r, 130));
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
        .update({
          onboarding_completed: true,
          onboarding_data: answers,
          account_name: accountName.trim(),
          starting_balance: balanceNum,
          currency,
          display_name: accountName.trim(),
        })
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

      await new Promise((r) => setTimeout(r, 1100));
      setPhase("done");
      await new Promise((r) => setTimeout(r, 900));
      navigate({ to: "/journal" });
    } catch (err) {
      setFinalizing(false);
      toast.error(err instanceof Error ? err.message : "Save failed");
    }
  };

  const back = () => {
    if (step === 0) return;
    setDirection(-1);
    setStep(step - 1);
  };

  useEffect(() => {
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }, [step]);

  if (finalizing) {
    const reveal = [
      { key: "account", value: `${accountName} · ${balanceNum.toLocaleString()} ${currency}` },
      ...allPicked,
      { key: "goal", value: `${goalText} · ${goalDays}d` },
    ];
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
            {phase === "done" && (
              <Check className="h-10 w-10 text-emerald-400 animate-scale-in" strokeWidth={3} />
            )}
          </div>
        </div>
        <h2 className="text-2xl font-bold tracking-tight animate-fade-in">
          {phase === "reveal" && "Your profile"}
          {phase === "loading" && "Building Trading Flow for you"}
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
        {isAccountStep ? (
          <>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">Create your account</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Set up your trading account. You can change this later.
            </p>

            <div className="mt-8 space-y-5">
              <Field label="Account name">
                <div className="relative">
                  <User className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    placeholder="e.g. Main Account"
                    className="w-full rounded-2xl border border-border bg-secondary/40 py-4 pl-11 pr-4 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                  />
                </div>
              </Field>

              <Field label="Starting balance">
                <div className="relative">
                  <Wallet className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    inputMode="decimal"
                    value={balance}
                    onChange={(e) => setBalance(e.target.value.replace(",", "."))}
                    placeholder="10000"
                    className="w-full rounded-2xl border border-border bg-secondary/40 py-4 pl-11 pr-20 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                    {currency}
                  </span>
                </div>
              </Field>

              <Field label="Currency">
                <div className="grid grid-cols-5 gap-2">
                  {CURRENCIES.map((c) => (
                    <button
                      key={c}
                      onClick={() => setCurrency(c)}
                      className={`rounded-2xl border py-3 text-sm font-medium transition-all active:scale-[0.98] ${
                        currency === c
                          ? "border-primary bg-primary/10 text-foreground"
                          : "border-border bg-secondary/40 text-muted-foreground"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </Field>
            </div>
          </>
        ) : isGoalStep ? (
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

              <Field label="Timeframe">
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
                    onChange={(e) =>
                      setGoalDays(Math.max(1, Math.min(365, Number(e.target.value) || 1)))
                    }
                    className="col-span-4 rounded-2xl border border-border bg-secondary/40 px-4 py-3 text-center text-sm focus:border-primary focus:outline-none"
                  />
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Pick a preset or enter custom days (1–365).
                </p>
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
        {(isAccountStep || isGoalStep || current?.multi) && (
          <button
            onClick={next}
            disabled={!canNext}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-4 font-semibold text-primary-foreground glow transition-all active:scale-[0.98] disabled:opacity-40"
          >
            {isLast ? "Finish" : "Continue"}
            <ArrowRight className="h-4 w-4" />
          </button>
        )}
        {current?.multi && (
          <p className="mt-3 text-center text-[11px] text-muted-foreground">
            Multiple selection allowed
          </p>
        )}
        {current && !current.multi && (
          <p className="text-center text-[11px] text-muted-foreground">
            Tap an answer to continue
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
