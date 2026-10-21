import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { setAppLanguage } from "@/i18n";
import { COUNTRIES, langForCountry } from "@/i18n/countries";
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
  Search,
  AtSign,
  Star,
  Quote,
  Upload,
  ImageIcon,
  TrendingUp,
  TrendingDown,
  Loader2,
} from "lucide-react";
import { VoiceNote } from "@/components/VoiceNote";
import { useServerFn } from "@tanstack/react-start";
import { analyzeChart } from "@/lib/ai.functions";
import {
  ChartMarker,
  createMarkedAnalysisDataUrl,
  fileToAnalysisDataUrl,
  type MarkStep,
} from "@/components/ChartMarker";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({ meta: [
    { title: "Trading Flow | Personalize your journal" },
    { name: "description", content: "Set up your Trading Flow profile, trading preferences and goals." },
    { property: "og:title", content: "Trading Flow | Personalize your journal" },
    { property: "og:description", content: "Set up your Trading Flow profile, trading preferences and goals." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: OnboardingPage,
});

type Question = {
  key: string;
  section: string;
  multi: boolean;
  options: string[];
};

// Questions defined as keys; options are translation keys under onboarding.q.<key>.optN
const QUESTIONS: Question[] = [
  { key: "experience", section: "1", multi: true, options: ["opt1", "opt2", "opt3", "opt4"] },
  {
    key: "markets",
    section: "1",
    multi: true,
    options: ["opt1", "opt2", "opt3", "opt4", "opt5", "opt6"],
  },
  {
    key: "biggest_challenge",
    section: "2",
    multi: true,
    options: ["opt1", "opt2", "opt3", "opt4", "opt5"],
  },
  {
    key: "frequent_mistake",
    section: "2",
    multi: true,
    options: ["opt1", "opt2", "opt3", "opt4", "opt5"],
  },
  {
    key: "discipline",
    section: "2",
    multi: true,
    options: ["opt1", "opt2", "opt3", "opt4", "opt5"],
  },
  {
    key: "after_loss",
    section: "2",
    multi: true,
    options: ["opt1", "opt2", "opt3", "opt4", "opt5"],
  },
  { key: "identity", section: "4", multi: true, options: ["opt1", "opt2", "opt3", "opt4", "opt5"] },
];

// Step layout: [0]=Username, [1]=Country, [2]=Rate, [3..7]=Questions 0-4, [8]=Chart, [9..10]=Questions 5-6, [11]=Goal
const USERNAME_STEP = 0;
const COUNTRY_STEP = 1;
const RATE_STEP = 2;
const FIRST_QUESTION_STEP = 3;
const QUESTIONS_BEFORE_CHART = 5;
const CHART_STEP = FIRST_QUESTION_STEP + QUESTIONS_BEFORE_CHART; // 8
const SECOND_QUESTION_STEP = CHART_STEP + 1; // 9
const GOAL_STEP = SECOND_QUESTION_STEP + (QUESTIONS.length - QUESTIONS_BEFORE_CHART); // 11
const TOTAL_STEPS = GOAL_STEP + 1; // 12

const BUILD_STEPS = [
  { key: "s1", icon: Brain, ms: 1800 },
  { key: "s2", icon: Target, ms: 1700 },
  { key: "s3", icon: ShieldCheck, ms: 1600 },
  { key: "s4", icon: Sparkles, ms: 1900 },
  { key: "s5", icon: LineChart, ms: 1500 },
  { key: "s6", icon: Zap, ms: 1500 },
] as const;

function OnboardingPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [country, setCountry] = useState<string | null>(null);
  const [countrySearch, setCountrySearch] = useState("");
  const [finalizing, setFinalizing] = useState(false);
  const [buildIndex, setBuildIndex] = useState(0);
  const [buildDone, setBuildDone] = useState(false);

  const [username, setUsername] = useState("");
  const [usernameChecking, setUsernameChecking] = useState(false);
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);

  const [goalText, setGoalText] = useState("");
  const [goalDays, setGoalDays] = useState(30);

  // Rate step state
  const [rateStars, setRateStars] = useState(0);
  const [rateHover, setRateHover] = useState(0);

  // Chart step state
  const analyze = useServerFn(analyzeChart);
  type ChartAnalysis = {
    asset?: string;
    direction?: "long" | "short";
    entry?: number;
    stop_loss?: number;
    take_profit?: number;
    rr?: number;
    confidence?: number;
    reasoning?: string;
  };
  const [chartPreview, setChartPreview] = useState<string | null>(null);
  const [chartStage, setChartStage] = useState<
    "idle" | "uploading" | "mark" | "analyzing" | "done"
  >("idle");
  const [chartPendingDataUrl, setChartPendingDataUrl] = useState<string | null>(null);
  const [chartEntryPct, setChartEntryPct] = useState(50);
  const [chartSlPct, setChartSlPct] = useState(75);
  const [chartTpPcts, setChartTpPcts] = useState<number[]>([25]);
  const [chartMarkStep, setChartMarkStep] = useState<MarkStep>("entry");
  const [chartAnalysis, setChartAnalysis] = useState<ChartAnalysis | null>(null);
  const [chartAsset, setChartAsset] = useState("");
  const [chartDirection, setChartDirection] = useState<"long" | "short">("long");
  const [chartEntry, setChartEntry] = useState("");
  const [chartStopLoss, setChartStopLoss] = useState("");
  const [chartTp, setChartTp] = useState("");
  const [chartRr, setChartRr] = useState("");
  const [chartNotes, setChartNotes] = useState("");
  const [, setChartNotesAudio] = useState<Blob | null>(null);

  const confirmChartMarks = async () => {
    if (!chartPendingDataUrl) return;
    setChartStage("analyzing");
    try {
      const markedDataUrl = await createMarkedAnalysisDataUrl(chartPendingDataUrl, [
        { pct: chartEntryPct, color: "#3b82f6", label: "ENTRY" },
        { pct: chartSlPct, color: "#ef4444", label: "STOP LOSS" },
        ...chartTpPcts.map((pct, index) => ({
          pct,
          color: "#10b981",
          label: chartTpPcts.length > 1 ? `TP ${index + 1}` : "TAKE PROFIT",
        })),
      ]);
      const res = (await analyze({
        data: {
          imageDataUrl: markedDataUrl,
          entryY: chartEntryPct / 100,
          stopLossY: chartSlPct / 100,
          takeProfitYs: chartTpPcts.map((p) => p / 100),
        },
      })) as ChartAnalysis & {
        chart_detected?: boolean;
        unreadable_reason?: string;
        take_profits?: number[];
      };
      if (res?.chart_detected === false) {
        toast.error(
          res.unreadable_reason ||
            t("onboarding.chart.noChart", {
              defaultValue: "No trading chart detected in this screenshot.",
            }),
        );
        setChartPreview(null);
        setChartPendingDataUrl(null);
        setChartStage("idle");
        return;
      }
      const tps = Array.isArray(res.take_profits)
        ? res.take_profits
        : res.take_profit != null
          ? [res.take_profit]
          : [];
      setChartAnalysis(res);
      setChartAsset(res.asset ?? "");
      let dir: "long" | "short" = chartDirection;
      if (res.direction === "long" || res.direction === "short") dir = res.direction;
      else if (res.entry != null && tps[0] != null) dir = tps[0] > res.entry ? "long" : "short";
      else if (res.entry != null && res.stop_loss != null)
        dir = res.stop_loss < res.entry ? "long" : "short";
      setChartDirection(dir);
      setChartEntry(res.entry != null ? String(res.entry) : "");
      setChartStopLoss(res.stop_loss != null ? String(res.stop_loss) : "");
      setChartTp(tps[0] != null ? String(tps[0]) : "");
      if (res.rr != null) setChartRr(String(res.rr));
      else if (res.entry != null && res.stop_loss != null && tps[0] != null) {
        const risk = Math.abs(res.entry - res.stop_loss);
        if (risk > 0) setChartRr((Math.abs(tps[0] - res.entry) / risk).toFixed(2));
      }
      setChartStage("done");
    } catch (err) {
      console.error("onboarding chart analysis failed", err);
      toast.error(
        t("onboarding.chart.analysisFailed", {
          defaultValue: "AI analysis failed. Please try another screenshot.",
        }),
      );
      setChartStage("mark");
    }
  };



  const [customInputs, setCustomInputs] = useState<Record<string, string>>({});
  const [customOptions, setCustomOptions] = useState<Record<string, string[]>>({});
  const [countryExpanded, setCountryExpanded] = useState(false);

  const isUsernameStep = step === USERNAME_STEP;
  const isCountryStep = step === COUNTRY_STEP;
  const isRateStep = step === RATE_STEP;
  const isChartStep = step === CHART_STEP;
  const isGoalStep = step === GOAL_STEP;
  const currentQuestionIndex =
    step >= FIRST_QUESTION_STEP && step < CHART_STEP
      ? step - FIRST_QUESTION_STEP
      : step >= SECOND_QUESTION_STEP && step < GOAL_STEP
        ? step - SECOND_QUESTION_STEP + QUESTIONS_BEFORE_CHART
        : -1;
  const current =
    !isUsernameStep && !isCountryStep && !isRateStep && !isChartStep && !isGoalStep
      ? QUESTIONS[currentQuestionIndex]
      : null;
  const selected = current ? (answers[current.key] ?? []) : [];

  const usernameValid = /^[a-z0-9_]{3,20}$/.test(username);

  const canNext = isUsernameStep
    ? usernameValid && !usernameChecking && usernameAvailable !== false
    : isCountryStep
      ? !!country
      : isRateStep
        ? true
        : isChartStep
          ? true
          : isGoalStep
            ? goalText.trim().length > 2 && goalDays > 0
            : selected.length > 0;
  const isLast = isGoalStep;

  const sectionInfo = isUsernameStep
    ? { num: "0", label: t("onboarding.username.section", { defaultValue: "Dein Profil" }) }
    : isCountryStep
      ? { num: "0", label: t("onboarding.country.section") }
      : isRateStep
        ? { num: "★", label: t("onboarding.rate.section", { defaultValue: "Loved by traders" }) }
        : isChartStep
          ? { num: "AI", label: t("onboarding.chart.section", { defaultValue: "Trade Analyzer" }) }
          : isGoalStep
            ? { num: "3", label: t("onboarding.goal.section") }
            : { num: current!.section, label: t(`onboarding.sections.${current!.section}` as any) };

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter(
      (c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q),
    );
  }, [countrySearch]);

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

  const addCustomOption = () => {
    if (!current) return;
    const val = (customInputs[current.key] ?? "").trim();
    if (!val) return;
    setCustomOptions((prev) => ({
      ...prev,
      [current.key]: [...(prev[current.key] ?? []), val],
    }));
    setAnswers((prev) => {
      const arr = prev[current.key] ?? [];
      if (arr.includes(val)) return prev;
      return { ...prev, [current.key]: [...arr, val] };
    });
    setCustomInputs((prev) => ({ ...prev, [current.key]: "" }));
  };

  const pickCountry = (code: string) => {
    setCountry(code);
    const lang = langForCountry(code);
    setAppLanguage(lang);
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

      const { error: pErr } = await supabase.from("profiles").upsert(
        {
          id: uid,
          onboarding_completed: true,
          onboarding_data: answers,
          country: country ?? undefined,
        },
        { onConflict: "id" },
      );
      if (pErr) throw pErr;

      const { error: gErr } = await supabase.from("goals").upsert(
        {
          user_id: uid,
          custom_goal_text: null,
          custom_goal_days: null,
          custom_goal_started_at: null,
        },
        { onConflict: "user_id" },
      );
      if (gErr) throw gErr;

      // Save the onboarding goal exactly like a goal created inside the app
      const { error: ugErr } = await supabase.from("user_goals").insert({
        user_id: uid,
        title: goalText.trim(),
        target_days: Math.max(1, Math.min(365, goalDays || 30)),
        category: "Trading",
      });
      if (ugErr) console.warn("user_goals insert failed", ugErr);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    }

    await new Promise((r) => setTimeout(r, 800));
    // The shared account gate resolves access; never decide from a pending snapshot.
    navigate({ to: "/dashboard", replace: true });
  };

  const next = async () => {
    if (!canNext) return;
    if (isChartStep && chartStage !== "done") {
      toast.error(
        t("onboarding.chart.noImage", {
          defaultValue: "Please upload a screenshot first — or skip this step below.",
        }),
      );
      return;
    }
    if (isUsernameStep) {
      setUsernameChecking(true);
      try {
        const uname = username.trim().toLowerCase();
        const { data: avail, error: availErr } = await supabase.rpc("username_available", {
          _username: uname,
        });
        if (availErr) throw availErr;
        if (!avail) {
          toast.error("Username ist bereits vergeben");
          return;
        }
        const { data: userData } = await supabase.auth.getUser();
        const uid = userData.user?.id;
        if (!uid) throw new Error("Not authenticated");
        const { error: upErr } = await supabase
          .from("profiles")
          .upsert({ id: uid, username: uname, display_name: uname }, { onConflict: "id" });
        if (upErr) {
          if (upErr.code === "23505" || /duplicate|unique/i.test(upErr.message)) {
            setUsernameAvailable(false);
            toast.error("Username ist bereits vergeben");
            return;
          }
          throw upErr;
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Fehler");
        return;
      } finally {
        setUsernameChecking(false);
      }
    }
    if (!isLast) {
      // Skip the deprecated rate step
      const nextStep = step + 1 === RATE_STEP ? step + 2 : step + 1;
      setStep(nextStep);
      return;
    }
    setFinalizing(true);
    runBuild();
  };

  const back = () => {
    if (step === 0) return;
    const prevStep = step - 1 === RATE_STEP ? step - 2 : step - 1;
    setStep(prevStep);
  };

  useEffect(() => {
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }, [step]);

  // Live username availability check (debounced)
  useEffect(() => {
    if (!isUsernameStep) return;
    if (!usernameValid) {
      setUsernameAvailable(null);
      return;
    }
    let cancelled = false;
    setUsernameChecking(true);
    const t = setTimeout(async () => {
      const uname = username.trim().toLowerCase();
      const { data, error } = await supabase.rpc("username_available", { _username: uname });
      if (cancelled) return;
      setUsernameAvailable(error ? null : !!data);
      setUsernameChecking(false);
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(t);
      setUsernameChecking(false);
    };
  }, [username, usernameValid, isUsernameStep]);

  useEffect(() => {
    setCountryExpanded(false);
  }, [step]);

  useEffect(() => {
    if (countrySearch.trim()) setCountryExpanded(true);
  }, [countrySearch]);

  // Restore saved progress so a reload or re-login resumes at the same question.
  const [progressLoaded, setProgressLoaded] = useState(false);
  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return;
      const { data: p } = await supabase
        .from("profiles")
        .select("username, onboarding_completed, onboarding_data, country")
        .eq("id", u.user.id)
        .maybeSingle();
      if (p?.onboarding_completed) {
        // Questions already done: never restart them; the app shows the paywall if needed.
        navigate({ to: "/dashboard", replace: true });
        return;
      }
      const hasUsername = !!p?.username && /^[a-z0-9_]{3,20}$/.test(p.username);
      if (hasUsername && p?.username) setUsername(p.username);
      const prog = (p?.onboarding_data as any)?.__progress;
      if (prog && typeof prog.step === "number") {
        if (prog.answers) setAnswers(prog.answers);
        if (prog.customOptions) setCustomOptions(prog.customOptions);
        if (typeof prog.goalText === "string") setGoalText(prog.goalText);
        if (typeof prog.goalDays === "number") setGoalDays(prog.goalDays);
        if (p?.country) setCountry(p.country);
        const s = prog.step === CHART_STEP ? CHART_STEP : prog.step;
        setStep(hasUsername || s !== USERNAME_STEP ? Math.max(0, s) : USERNAME_STEP);
      } else if (hasUsername) {
        setStep((s) => (s === USERNAME_STEP ? COUNTRY_STEP : s));
      }
      setProgressLoaded(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!progressLoaded || finalizing) return;
    const timer = setTimeout(async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return;
      await supabase
        .from("profiles")
        .update({
          onboarding_data: {
            __progress: { step, answers, customOptions, goalText, goalDays },
          } as any,
          ...(country ? { country } : {}),
        })
        .eq("id", u.user.id);
    }, 400);
    return () => clearTimeout(timer);
  }, [progressLoaded, step, answers, customOptions, goalText, goalDays, country, finalizing]);

  if (finalizing) {
    const total = BUILD_STEPS.length;
    const progress = buildDone ? 100 : Math.round(((buildIndex + 0.5) / total) * 100);
    const ActiveIcon = buildDone ? Check : BUILD_STEPS[buildIndex].icon;
    const R = 54;
    const C = 2 * Math.PI * R;
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-background px-6">
        {/* ambient glow */}
        <div className="pointer-events-none absolute left-1/2 top-1/3 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/15 blur-[110px] animate-pulse" />

        <div className="relative w-full max-w-sm animate-fade-in">
          {/* progress ring */}
          <div className="mx-auto mb-7 flex h-40 w-40 items-center justify-center">
            <div className="relative h-40 w-40">
              <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
                <defs>
                  <linearGradient id="fin-ring" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="var(--primary)" />
                    <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.35" />
                  </linearGradient>
                </defs>
                <circle cx="64" cy="64" r={R} fill="none" stroke="var(--secondary)" strokeWidth="6" />
                <circle
                  cx="64"
                  cy="64"
                  r={R}
                  fill="none"
                  stroke="url(#fin-ring)"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={C}
                  strokeDashoffset={C * (1 - progress / 100)}
                  style={{ transition: "stroke-dashoffset 900ms cubic-bezier(.22,1,.36,1)" }}
                />
              </svg>
              {/* orbiting dot */}
              <div className="absolute inset-0 animate-spin [animation-duration:3s]">
                <div className="absolute left-1/2 top-0 h-2 w-2 -translate-x-1/2 rounded-full bg-primary shadow-[0_0_12px_var(--primary)]" />
              </div>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <div
                  key={buildDone ? "done" : buildIndex}
                  className="mb-1 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 animate-scale-in"
                >
                  <ActiveIcon className="h-5 w-5 text-primary" />
                </div>
                <span className="text-2xl font-bold tabular-nums tracking-tight">{progress}%</span>
              </div>
            </div>
          </div>

          <div className="text-center">
            <p className="text-[10px] font-medium uppercase tracking-[0.25em] text-primary/80">
              {t("onboarding.finalizing.kicker")}
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight">
              {t("onboarding.finalizing.title")}
            </h2>
            <p className="mx-auto mt-2 max-w-[260px] text-xs leading-relaxed text-muted-foreground">
              {t("onboarding.finalizing.subtitle")}
            </p>
          </div>

          {/* current step */}
          <div className="mt-6 flex h-6 items-center justify-center">
            <span
              key={buildDone ? "done" : buildIndex}
              className="animate-fade-in text-sm font-medium text-foreground"
            >
              {t(`onboarding.finalizing.${BUILD_STEPS[Math.min(buildIndex, total - 1)].key}` as any)}
              {!buildDone && <span className="ml-0.5 animate-pulse">…</span>}
            </span>
          </div>

          {/* step dots */}
          <div className="mt-4 flex items-center justify-center gap-1.5">
            {BUILD_STEPS.map((s, i) => {
              const done = i < buildIndex || buildDone;
              const active = i === buildIndex && !buildDone;
              return (
                <div
                  key={s.key}
                  className={`h-1.5 rounded-full transition-all duration-500 ${
                    active ? "w-6 bg-primary" : done ? "w-1.5 bg-primary/60" : "w-1.5 bg-secondary"
                  }`}
                />
              );
            })}
          </div>
          <p className="mt-2 text-center text-[10px] text-muted-foreground">
            {t("onboarding.finalizing.step", { current: Math.min(buildIndex + 1, total), total })}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-background">
      <div className="flex-1 overflow-y-auto overscroll-contain px-5 pt-12 pb-6">
        <div className="flex items-center gap-3">
        <button
          onClick={back}
          disabled={step === 0}
          aria-label={t("common.back")}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border/60 bg-secondary/40 text-muted-foreground transition-all active:scale-95 disabled:opacity-30"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="flex flex-1 items-center gap-1">
          {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full transition-all duration-500 ${
                i < step ? "bg-primary" : i === step ? "bg-primary/70" : "bg-secondary"
              }`}
            />
          ))}
        </div>
      </div>

      <div className="mt-7 flex items-center gap-2">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/15 text-[11px] font-bold text-primary">
          {sectionInfo.num}
        </span>
        <p className="text-xs uppercase tracking-widest text-muted-foreground">
          {sectionInfo.label}
        </p>
      </div>

      <div key={step} className="animate-fade-in">
        {isUsernameStep ? (
          <>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">
              {t("onboarding.username.title", { defaultValue: "Wähle deinen Username" })}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {t("onboarding.username.subtitle", {
                defaultValue:
                  "3–20 Zeichen, nur a–z, 0–9 und _. Andere Trader sehen dich darunter.",
              })}
            </p>

            <div className="relative mt-6">
              <AtSign className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                autoFocus
                value={username}
                onChange={(e) =>
                  setUsername(
                    e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9_]/g, "")
                      .slice(0, 20),
                  )
                }
                placeholder="trader_123"
                className="w-full rounded-2xl border border-border bg-secondary/40 py-4 pl-11 pr-4 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </div>
            {username.length > 0 && !usernameValid && (
              <p className="mt-2 text-xs text-destructive">
                {t("onboarding.username.invalid", {
                  defaultValue: "3–20 Zeichen, nur a–z, 0–9, _",
                })}
              </p>
            )}
            {usernameValid && usernameChecking && (
              <p className="mt-2 text-xs text-muted-foreground">
                {t("onboarding.username.checking", { defaultValue: "Verfügbarkeit wird geprüft…" })}
              </p>
            )}
            {usernameValid && !usernameChecking && usernameAvailable === false && (
              <p className="mt-2 text-xs text-destructive">
                {t("onboarding.username.taken", {
                  defaultValue: "Dieser Username ist bereits vergeben. Bitte wähle einen anderen.",
                })}
              </p>
            )}
            {usernameValid && !usernameChecking && usernameAvailable === true && (
              <p className="mt-2 text-xs text-primary">
                {t("onboarding.username.available", { defaultValue: "Username ist verfügbar" })}
              </p>
            )}
          </>
        ) : isCountryStep ? (
          <>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">
              {t("onboarding.country.title")}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">{t("onboarding.country.subtitle")}</p>

            <div className="relative mt-6">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={countrySearch}
                onChange={(e) => setCountrySearch(e.target.value)}
                placeholder={t("onboarding.country.searchPlaceholder")}
                className="w-full rounded-2xl border border-border bg-secondary/40 py-3.5 pl-11 pr-4 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <div className="mt-4 space-y-2">
              {filteredCountries
                .slice(0, countryExpanded ? filteredCountries.length : 3)
                .map((c) => {
                  const active = country === c.code;
                  return (
                    <button
                      key={c.code}
                      onClick={() => pickCountry(c.code)}
                      className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-left text-sm font-medium transition-all active:scale-[0.98] ${
                        active
                          ? "border-primary bg-primary/10 text-foreground"
                          : "border-border bg-secondary/40 text-muted-foreground"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <span className="text-xl leading-none">{c.flag}</span>
                        <span>{c.name}</span>
                      </span>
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
              {filteredCountries.length > 3 && (
                <button
                  onClick={() => setCountryExpanded((e) => !e)}
                  className="flex w-full items-center justify-center gap-1 rounded-2xl border border-dashed border-border/60 py-3 text-sm font-medium text-muted-foreground transition-all active:scale-[0.98]"
                >
                  {countryExpanded
                    ? t("onboarding.less", { defaultValue: "Weniger anzeigen" })
                    : t("onboarding.showAll", {
                        n: filteredCountries.length - 3,
                        defaultValue: `+${filteredCountries.length - 3} mehr anzeigen`,
                      })}
                </button>
              )}
            </div>
          </>
        ) : isRateStep ? (
          <>
            <h1 className="mt-2 text-2xl font-bold tracking-tight">
              {t("onboarding.rate.title", { defaultValue: "Möchtest du uns unterstützen?" })}
            </h1>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {t("onboarding.rate.subtitle", {
                defaultValue:
                  "Eine Bewertung hilft anderen Tradern, uns zu finden — dauert nur 5 Sekunden.",
              })}
            </p>

            <div className="mt-5 flex items-center justify-center gap-2 text-xs">
              <div className="flex gap-0.5">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Star key={i} className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                ))}
              </div>
              <span className="font-semibold">4.9</span>
              <span className="text-muted-foreground">· 12.480+ Trader</span>
            </div>

            <div className="mt-5 rounded-2xl border border-border/60 bg-secondary/30 p-4 text-center">
              <p className="text-[12px] font-medium text-muted-foreground">
                {t("onboarding.rate.tapStars", {
                  defaultValue: "Wie viele Sterne würdest du uns geben?",
                })}
              </p>
              <div className="mt-3 flex items-center justify-center gap-1.5">
                {[1, 2, 3, 4, 5].map((i) => {
                  const active = i <= (rateHover || rateStars);
                  return (
                    <button
                      key={i}
                      type="button"
                      onMouseEnter={() => setRateHover(i)}
                      onMouseLeave={() => setRateHover(0)}
                      onClick={() => setRateStars(i)}
                      className="p-1 transition-transform active:scale-90"
                      aria-label={`${i} Stern${i > 1 ? "e" : ""}`}
                    >
                      <Star
                        className={`h-8 w-8 transition-colors ${
                          active ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/40"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-3 space-y-2">
              {[
                {
                  name: "Marco K.",
                  role: "Day Trader",
                  stars: 5,
                  q: t("onboarding.rate.t1", {
                    defaultValue: "Endlich ein Journal, das meine Psyche versteht.",
                  }),
                },
                {
                  name: "Sarah T.",
                  role: "Forex",
                  stars: 5,
                  q: t("onboarding.rate.t2", {
                    defaultValue: "Win-Rate in 6 Wochen um 18% verbessert.",
                  }),
                },
              ].map((tt, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-border/60 bg-secondary/30 px-3 py-2"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-semibold text-foreground">
                      {tt.name}{" "}
                      <span className="font-normal text-muted-foreground">· {tt.role}</span>
                    </p>
                    <div className="flex gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`h-2.5 w-2.5 ${
                            s <= tt.stars
                              ? "fill-yellow-400 text-yellow-400"
                              : "text-muted-foreground/30"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="mt-0.5 text-[12px] leading-snug text-foreground/85">"{tt.q}"</p>
                </div>
              ))}
            </div>
          </>
        ) : isChartStep ? (
          <>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">
              {t("onboarding.chart.title", { defaultValue: "Journal your trade" })}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {t("onboarding.chart.subtitle", {
                defaultValue: "Upload a chart screenshot and the AI reads the exact values from it.",
              })}
            </p>
            <p className="mt-2 rounded-xl border border-dashed border-border/60 bg-secondary/20 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
              {t("onboarding.chart.disclaimer", {
                defaultValue:
                  "Tip: the AI reads asset, entry, stop loss and take profit directly from your screenshot.",
              })}
            </p>

            {!chartPreview ? (
              <label className="mt-7 flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-border/60 bg-secondary/20 px-6 py-12 text-center transition-all hover:border-primary/60 hover:bg-primary/5">
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    if (!file.type.startsWith("image/")) {
                      toast.error(
                        t("onboarding.chart.notAnImage", {
                          defaultValue: "Please choose an image file.",
                        }),
                      );
                      return;
                    }
                    setChartPreview(URL.createObjectURL(file));
                    setChartStage("uploading");
                    try {
                      const dataUrl = await fileToAnalysisDataUrl(file);
                      setChartPendingDataUrl(dataUrl);
                      setChartEntryPct(50);
                      setChartSlPct(75);
                      setChartTpPcts([25]);
                      setChartMarkStep("entry");
                      setChartEntry("");
                      setChartStopLoss("");
                      setChartTp("");
                      setChartStage("mark");
                    } catch (err) {
                      console.error("onboarding chart prepare failed", err);
                      toast.error(
                        t("onboarding.chart.analysisFailed", {
                          defaultValue: "AI analysis failed. Please try another screenshot.",
                        }),
                      );
                      setChartPreview(null);
                      setChartStage("idle");
                    }
                  }}
                />
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15">
                  <Upload className="h-6 w-6 text-primary" />
                </div>
                <p className="mt-4 text-sm font-semibold">
                  {t("onboarding.chart.cta", { defaultValue: "Screenshot auswählen" })}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("onboarding.chart.hint", { defaultValue: "PNG, JPG · max. 10 MB" })}
                </p>
              </label>
            ) : chartStage === "mark" && chartPendingDataUrl ? (
              <div className="mt-5">
                <ChartMarker
                  imageUrl={chartPendingDataUrl}
                  step={chartMarkStep}
                  entryPct={chartEntryPct}
                  slPct={chartSlPct}
                  tpPcts={chartTpPcts}
                  onEntryPctChange={setChartEntryPct}
                  onSlPctChange={setChartSlPct}
                  onTpPctsChange={setChartTpPcts}
                  onStepChange={setChartMarkStep}
                  onContinue={confirmChartMarks}
                  onRetake={() => {
                    setChartPreview(null);
                    setChartPendingDataUrl(null);
                    setChartStage("idle");
                  }}
                />
              </div>
            ) : (
              <div className="mt-7 space-y-4">
                <div className="relative overflow-hidden rounded-3xl border border-border/60 bg-secondary/30">
                  <img
                    src={chartPreview}
                    alt="Chart preview"
                    className="h-48 w-full object-cover"
                  />
                  {(chartStage === "uploading" || chartStage === "analyzing") && (
                    <>
                      <div className="pointer-events-none absolute inset-0 overflow-hidden">
                        <div className="scan-glow" />
                        <div className="scan-bar" />
                      </div>
                      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border border-border/40 bg-background/80 px-3 py-1.5 backdrop-blur-md">
                        {chartStage === "uploading" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5 animate-pulse text-primary" />
                        )}
                        <p className="text-[11px] font-semibold tracking-wide">
                          {chartStage === "uploading" ? "Uploading…" : "AI is analyzing…"}
                        </p>
                      </div>
                    </>
                  )}
                </div>


                {chartStage === "done" && (
                  <div className="animate-fade-in space-y-4 rounded-3xl border border-primary/30 bg-primary/5 p-5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        <Sparkles className="h-4 w-4 text-primary" />
                        Detected by AI
                      </div>
                      {typeof chartAnalysis?.confidence === "number" && (
                        <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[10px] font-semibold text-primary">
                          {Math.round((chartAnalysis.confidence ?? 0) * 100)}%
                        </span>
                      )}
                    </div>

                    <ChartField
                      label="Asset"
                      value={chartAsset}
                      onChange={setChartAsset}
                      placeholder="BTCUSD"
                    />

                    <div>
                      <p className="text-xs uppercase tracking-wider text-muted-foreground">
                        Direction
                      </p>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        {(["long", "short"] as const).map((d) => (
                          <button
                            key={d}
                            onClick={() => setChartDirection(d)}
                            className={`flex items-center justify-center gap-1.5 rounded-2xl py-2.5 text-sm font-semibold capitalize transition-all ${
                              chartDirection === d
                                ? d === "long"
                                  ? "bg-emerald-500/20 text-emerald-400"
                                  : "bg-destructive/20 text-destructive"
                                : "bg-secondary text-muted-foreground"
                            }`}
                          >
                            {d === "long" ? (
                              <TrendingUp className="h-3.5 w-3.5" />
                            ) : (
                              <TrendingDown className="h-3.5 w-3.5" />
                            )}
                            {d}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <ChartField
                        label="Entry"
                        value={chartEntry}
                        onChange={setChartEntry}
                        type="number"
                      />
                      <ChartField
                        label="Stop Loss"
                        value={chartStopLoss}
                        onChange={setChartStopLoss}
                        type="number"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <ChartField
                        label="Take Profit"
                        value={chartTp}
                        onChange={setChartTp}
                        type="number"
                      />
                      <ChartField
                        label="R/R"
                        value={chartRr}
                        onChange={setChartRr}
                        type="number"
                        placeholder="1.5"
                      />
                    </div>

                    {chartAnalysis?.reasoning && (
                      <p className="rounded-2xl bg-secondary/40 p-3 text-xs leading-relaxed text-muted-foreground">
                        {chartAnalysis.reasoning}
                      </p>
                    )}

                    <VoiceNote
                      label="Notes"
                      value={chartNotes}
                      onChange={setChartNotes}
                      onAudioChange={setChartNotesAudio}
                      placeholder="What did you see? Type or speak…"
                    />

                    <button
                      onClick={() => {
                        setChartPreview(null);
                        setChartAnalysis(null);
                        setChartStage("idle");
                      }}
                      className="w-full rounded-xl border border-border/60 bg-secondary/40 py-2 text-xs font-medium text-muted-foreground transition-all active:scale-[0.98]"
                    >
                      <ImageIcon className="mr-1 inline h-3.5 w-3.5" />
                      {t("onboarding.chart.changeImage", { defaultValue: "Anderes Bild wählen" })}
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        ) : isGoalStep ? (
          <>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">{t("onboarding.goal.title")}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{t("onboarding.goal.subtitle")}</p>

            <div className="mt-8 space-y-5">
              <Field label={t("onboarding.goal.label")}>
                <div className="relative">
                  <Target className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={goalText}
                    onChange={(e) => setGoalText(e.target.value)}
                    placeholder={t("onboarding.goal.placeholder")}
                    className="w-full rounded-2xl border border-border bg-secondary/40 py-4 pl-11 pr-4 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                  />
                </div>
              </Field>

              <Field label={t("onboarding.goal.timeframe")}>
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
                    {t("common.days")}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {[
                    { label: t("onboarding.goal.preset1week"), days: 7 },
                    { label: t("onboarding.goal.preset2weeks"), days: 14 },
                    { label: t("onboarding.goal.preset1month"), days: 30 },
                    { label: t("onboarding.goal.preset3months"), days: 90 },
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
              {t(`onboarding.q.${current.key}` as any)}
            </h1>
            {(current.key === "markets" || current.key === "identity") && (
              <p className="mt-2 text-sm text-muted-foreground">
                {t(`onboarding.q.${current.key}.sub` as any)}
              </p>
            )}

            <div className="mt-7 space-y-2.5">
              {current.options.slice(0, 4).map((opt, i) => {
                const label = t(`onboarding.q.${current.key}.${opt}` as any);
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
                    <span>{label}</span>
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
              {(customOptions[current.key] ?? []).map((opt, i) => {
                const active = selected.includes(opt);
                return (
                  <button
                    key={`custom-${opt}-${i}`}
                    onClick={() => toggle(opt)}
                    style={{ animationDelay: `${(current.options.length + i) * 40}ms` }}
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
              <div className="flex items-center gap-2 rounded-2xl border border-dashed border-border/60 bg-secondary/20 px-3 py-2">
                <input
                  value={customInputs[current.key] ?? ""}
                  onChange={(e) =>
                    setCustomInputs((prev) => ({ ...prev, [current.key]: e.target.value }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustomOption();
                    }
                  }}
                  placeholder={t("onboarding.customPlaceholder", {
                    defaultValue: "Eigene Antwort hinzufügen…",
                  })}
                  className="flex-1 bg-transparent text-sm placeholder:text-muted-foreground focus:outline-none"
                />
                <button
                  onClick={addCustomOption}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 text-primary transition-all active:scale-90"
                >
                  +
                </button>
              </div>
            </div>
          </>
        ) : null}
      </div>
      </div>

      {!(isChartStep && chartStage !== "idle" && chartStage !== "done") && (
      <div className="shrink-0 border-t border-border/40 bg-background/95 px-5 py-5 backdrop-blur-md">
        <button
          onClick={next}
          disabled={!canNext}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-4 font-semibold text-primary-foreground glow transition-all active:scale-[0.98] disabled:opacity-40"
        >
          {isRateStep
            ? t("onboarding.rate.vote", { defaultValue: "Abstimmen" })
            : isLast
              ? t("common.finish")
              : t("common.continue")}
          <ArrowRight className="h-4 w-4" />
        </button>
        {current && (
          <p className="mt-3 text-center text-[11px] text-muted-foreground">
            {t("onboarding.multiSelectHint")}
          </p>
        )}
        {(isRateStep || isChartStep) && (
          <button
            onClick={() => setStep(step + 1)}
            className="mt-3 block w-full text-center text-[12px] font-medium text-muted-foreground/80 underline-offset-2 hover:underline"
          >
            {t("onboarding.noThanks", { defaultValue: "Nein, danke" })}
          </button>
        )}
      </div>
      )}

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

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border/60 bg-background/40 px-3 py-2">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-sm font-semibold text-foreground">{value}</p>
    </div>
  );
}

function ChartField({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <div>
      <label className="text-xs uppercase tracking-wider text-muted-foreground">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mt-2 w-full rounded-2xl bg-secondary p-3 text-sm outline-none ring-primary/40 focus:ring-2"
      />
    </div>
  );
}
