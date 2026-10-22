import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import {
  Check,
  Trash2,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Target,
  Sparkles,
  Flame,
  Plus,
  X,
  Trophy,
  XCircle,
  AlertCircle,
  Pencil,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { haptic } from "@/hooks/use-haptics";

export const Route = createFileRoute("/_authenticated/goals")({ component: GoalsPage });

type ResetFrequency = "daily" | "weekly" | "monthly";

type DailyTask = {
  id: string;
  title: string;
  sort_order: number;
  archived_at: string | null;
  created_at: string;
  list_id: string | null;
  list_title: string | null;
  reset_frequency?: ResetFrequency | null;
};

type DailyCompletion = {
  id: string;
  task_id: string;
  completed_date: string;
};

type UserGoal = {
  id: string;
  title: string;
  target_days: number;
  completed_at: string | null;
  archived_at: string | null;
  created_at: string;
  category?: string | null;
};

function GoalsPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();

  const { data: userGoals = [] } = useQuery({
    queryKey: ["user_goals"],
    queryFn: async (): Promise<UserGoal[]> => {
      const { data } = await supabase
        .from("user_goals")
        .select("*")
        .order("created_at", { ascending: false });
      return (data ?? []) as UserGoal[];
    },
  });

  const { data: mission } = useQuery({
    queryKey: ["onboarding_goal"],
    queryFn: async () => {
      const { data } = await supabase
        .from("goals")
        .select("custom_goal_text, custom_goal_days, custom_goal_started_at")
        .maybeSingle();
      return data;
    },
  });

  const completeMission = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    haptic("success");
    await supabase
      .from("goals")
      .update({ custom_goal_text: null, custom_goal_days: null, custom_goal_started_at: null })
      .eq("user_id", user.id);
    qc.invalidateQueries({ queryKey: ["onboarding_goal"] });
  };

  // Hide the legacy onboarding "mission" card when the same goal already exists as a regular goal
  const rawMission = mission?.custom_goal_text?.trim() ?? null;
  const missionText =
    rawMission &&
    !userGoals.some((g) => g.title?.trim().toLowerCase() === rawMission.toLowerCase())
      ? rawMission
      : null;
  const missionDays = mission?.custom_goal_days ?? null;
  const missionStart = mission?.custom_goal_started_at
    ? new Date(mission.custom_goal_started_at)
    : null;
  let missionDaysLeft: number | null = null;
  let missionPct = 0;
  if (missionStart && missionDays) {
    const elapsed = (Date.now() - missionStart.getTime()) / 86400000;
    missionDaysLeft = Math.max(0, Math.ceil(missionDays - elapsed));
    missionPct = Math.max(0, Math.min(100, (elapsed / missionDays) * 100));
  }

  const [addOpen, setAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDays, setNewDays] = useState("30");
  const [newCategory, setNewCategory] = useState("");
  const [activeCat, setActiveCat] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [showAllCompleted, setShowAllCompleted] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [editCategoryGoal, setEditCategoryGoal] = useState<UserGoal | null>(null);
  const [editCategoryValue, setEditCategoryValue] = useState("");
  const [savingCategory, setSavingCategory] = useState(false);

  const openCategoryEditor = (g: UserGoal) => {
    haptic("selection");
    setEditCategoryGoal(g);
    setEditCategoryValue((g.category ?? "").trim());
  };

  const saveCategory = async () => {
    if (!editCategoryGoal || !editCategoryValue.trim()) return;
    setSavingCategory(true);
    const { error } = await supabase
      .from("user_goals")
      .update({ category: editCategoryValue.trim() })
      .eq("id", editCategoryGoal.id);
    setSavingCategory(false);
    if (error) return toast.error(error.message);
    haptic("success");
    setEditCategoryGoal(null);
    qc.invalidateQueries({ queryKey: ["user_goals"] });
  };


  useEffect(() => {
    const openGoal = () => {
      setAddOpen(true);
    };
    window.addEventListener("open-new-goal", openGoal);
    return () => {
      window.removeEventListener("open-new-goal", openGoal);
    };
  }, []);

  const addGoal = async () => {
    setSaving(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setSaving(false);
      return;
    }

    if (!newTitle.trim() || !newCategory.trim()) {
      setSaving(false);
      return;
    }

    const days = Math.max(1, Math.min(365, parseInt(newDays) || 30));
    const { error } = await supabase.from("user_goals").insert({
      user_id: user.id,
      title: newTitle.trim(),
      target_days: days,
      category: newCategory.trim() || null,
    });
    setSaving(false);
    if (error) return toast.error(error.message);
    setNewTitle("");
    setNewDays("30");
    setNewCategory("");
    setAddOpen(false);
    haptic("success");
    qc.invalidateQueries({ queryKey: ["user_goals"] });
  };

  const completeGoal = async (id: string) => {
    haptic("success");
    setCompletingId(id);
    setExpandedId(null);

    setTimeout(async () => {
      await supabase
        .from("user_goals")
        .update({ completed_at: new Date().toISOString(), archived_at: new Date().toISOString() })
        .eq("id", id);
      await qc.invalidateQueries({ queryKey: ["user_goals"] });
      setCompletingId(null);
    }, 900);
  };

  // Deleting a goal removes it entirely — it must NOT count as "Lost".
  // A goal only counts as lost once its time actually ran out.
  const deleteGoal = async (id: string) => {
    await supabase.from("user_goal_checkins").delete().eq("goal_id", id);
    const { error } = await supabase.from("user_goals").delete().eq("id", id);
    if (error) toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["user_goals"] });
  };

  const addDaysToGoal = async (id: string, currentTarget: number, extra: number) => {
    haptic("selection");
    const newTarget = Math.max(1, Math.min(365, currentTarget + extra));
    await supabase.from("user_goals").update({ target_days: newTarget }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["user_goals"] });
  };

  const activeGoals = userGoals
    .filter((g) => !g.archived_at)
    .sort((a, b) => {
      const daysLeft = (g: UserGoal) => {
        const elapsed = (Date.now() - new Date(g.created_at).getTime()) / 86400000;
        return Math.max(0, Math.ceil(g.target_days - elapsed));
      };
      return daysLeft(a) - daysLeft(b);
    });
  const historyGoals = userGoals
    .filter((g) => g.archived_at)
    .sort((a, b) => new Date(b.archived_at!).getTime() - new Date(a.archived_at!).getTime());

  const visibleHistory = showAllCompleted ? historyGoals : historyGoals.slice(0, 3);

  // Existing categories (for quick picking in the add dialog)
  const knownCategories = Array.from(
    new Set(
      userGoals
        .map((g) => (g.category ?? "").trim())
        .filter((c) => c.length > 0)
        .map((c) => c)
    )
  ).sort((a, b) => a.localeCompare(b));

  // Group active goals by category (uncategorised last)
  const groupedActive: { key: string; label: string | null; goals: UserGoal[] }[] = [];
  for (const g of activeGoals) {
    const label = (g.category ?? "").trim() || null;
    const key = label ?? "__none__";
    let group = groupedActive.find((gr) => gr.key === key);
    if (!group) {
      group = { key, label, goals: [] };
      groupedActive.push(group);
    }
    group.goals.push(g);
  }
  groupedActive.sort((a, b) => {
    if (a.label === null) return 1;
    if (b.label === null) return -1;
    return a.label.localeCompare(b.label);
  });

  const currentGroup =
    groupedActive.find((gr) => gr.key === activeCat) ??
    groupedActive[0] ?? { key: "__none__", label: null, goals: [] as UserGoal[] };

  const completedCount = historyGoals.filter((g) => g.completed_at).length;
  const failedCount = historyGoals.filter((g) => !g.completed_at).length;
  const inProgressCount = activeGoals.length + (missionText ? 1 : 0);

  return (
    <div className="px-5 pt-14 pb-32">
      <div className="mb-5">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Performance</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">{t("goals.title")}</h1>
      </div>

      <div className="mb-5 grid grid-cols-3 gap-2">
        <div className="relative isolate flex min-h-[76px] flex-col justify-between overflow-hidden rounded-2xl [clip-path:inset(0_round_1rem)] border border-success/30 bg-gradient-to-br from-success/20 via-success/10 to-success/5 p-2.5 backdrop-blur-xl">
          <div className="pointer-events-none absolute -right-6 -top-6 h-16 w-16 rounded-full bg-success/30 blur-2xl" />
          <div className="flex items-start justify-between">
            <p className="max-w-[60%] text-[8px] font-semibold uppercase leading-tight tracking-wider text-success/90">
              {t("goals.completed", { defaultValue: "Done" })}
            </p>
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-success/25 text-success shadow-sm ring-1 ring-success/30">
              <Trophy className="h-3 w-3" />
            </div>
          </div>
          <p className="text-2xl font-bold tabular-nums leading-none text-success">
            {completedCount}
          </p>
        </div>
        <div className="relative isolate flex min-h-[76px] flex-col justify-between overflow-hidden rounded-2xl [clip-path:inset(0_round_1rem)] border border-destructive/30 bg-gradient-to-br from-destructive/20 via-destructive/10 to-destructive/5 p-2.5 backdrop-blur-xl">
          <div className="pointer-events-none absolute -right-6 -top-6 h-16 w-16 rounded-full bg-destructive/30 blur-2xl" />
          <div className="flex items-start justify-between">
            <p className="max-w-[60%] text-[8px] font-semibold uppercase leading-tight tracking-wider text-destructive/90">
              {t("goals.failed", { defaultValue: "Failed" })}
            </p>
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-destructive/25 text-destructive shadow-sm ring-1 ring-destructive/30">
              <XCircle className="h-3 w-3" />
            </div>
          </div>
          <p className="text-2xl font-bold tabular-nums leading-none text-destructive">
            {failedCount}
          </p>
        </div>
        <div className="relative isolate flex min-h-[76px] flex-col justify-between overflow-hidden rounded-2xl [clip-path:inset(0_round_1rem)] border border-warning/30 bg-gradient-to-br from-warning/20 via-warning/10 to-warning/5 p-2.5 backdrop-blur-xl">
          <div className="pointer-events-none absolute -right-6 -top-6 h-16 w-16 rounded-full bg-warning/30 blur-2xl" />
          <div className="flex items-start justify-between">
            <p className="max-w-[60%] text-[8px] font-semibold uppercase leading-tight tracking-wider text-warning/90">
              {t("goals.inProgress", { defaultValue: "Active" })}
            </p>
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-warning/25 text-warning shadow-sm ring-1 ring-warning/30">
              <Flame className="h-3 w-3" />
            </div>
          </div>
          <p className="text-2xl font-bold tabular-nums leading-none text-warning">
            {inProgressCount}
          </p>
        </div>
      </div>

      {missionText && (
        <div className="mb-3">
          <MissionCard
            title={missionText}
            daysLeft={missionDaysLeft ?? missionDays ?? 0}
            targetDays={missionDays ?? 0}
            pct={missionPct}
            expanded={expandedId === "__mission__"}
            onToggle={() => {
              haptic("selection");
              setExpandedId(expandedId === "__mission__" ? null : "__mission__");
            }}
            onComplete={completeMission}
          />
        </div>
      )}

      {activeGoals.length === 0 && !missionText ? (
        <div className="glass mt-4 rounded-3xl border border-dashed border-border/50 bg-card/30 p-8 text-center">
          <button
            type="button"
            onClick={() => {
              haptic("selection");
              setAddOpen(true);
            }}
            className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/30 transition-all active:scale-95"
            aria-label={t("goals.add", { defaultValue: "Add goal" })}
          >
            <Plus className="h-7 w-7" strokeWidth={2.5} />
          </button>
          <p className="text-base font-semibold text-foreground/90">
            {t("goals.empty", { defaultValue: "No active goals" })}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("goals.emptyHint", { defaultValue: "Tap + to create your first goal." })}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedActive.length > 1 && (
            <div className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {groupedActive.map((group) => {
                const active = group.key === currentGroup.key;
                return (
                  <button
                    key={group.key}
                    type="button"
                    onClick={() => {
                      haptic("selection");
                      setActiveCat(group.key);
                    }}
                    className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition-all active:scale-95 ${
                      active
                        ? "border-primary/40 bg-primary/15 text-primary"
                        : "border-border/50 bg-card/50 text-muted-foreground"
                    }`}
                  >
                    {group.label ?? t("goals.uncategorized", { defaultValue: "Uncategorized" })}
                    <span className="ml-1.5 opacity-70">{group.goals.length}</span>
                  </button>
                );
              })}
            </div>
          )}
          <div className="space-y-3">
            {currentGroup.goals.map((g) => (
              <GoalCard
                key={g.id}
                goal={g}
                expanded={expandedId === g.id}
                completing={completingId === g.id}
                onToggle={() => {
                  haptic("selection");
                  setExpandedId(expandedId === g.id ? null : g.id);
                }}
                onComplete={() => completeGoal(g.id)}
                onDelete={() => deleteGoal(g.id)}
                onAddDays={(extra) => addDaysToGoal(g.id, g.target_days, extra)}
                onEditCategory={() => openCategoryEditor(g)}
              />
            ))}
          </div>
        </div>
      )}


      {historyGoals.length > 0 && (
        <div className="mt-8">
          <button
            onClick={() => {
              haptic("selection");
              setHistoryOpen((v) => !v);
            }}
            className="mb-3 flex w-full items-end justify-between"
          >
            <div className="text-left">
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground/80">
                {t("goals.history", { defaultValue: "History" })}
              </p>
              <h2 className="mt-0.5 text-lg font-semibold tracking-tight">
                {t("goals.history", { defaultValue: "History" })}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">{historyGoals.length}</span>
              {historyOpen ? (
                <ChevronUp className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              )}
            </div>
          </button>
          {historyOpen && (
            <>
              <div className="space-y-2">
                {visibleHistory.map((g) => (
                  <HistoryGoalRow key={g.id} goal={g} />
                ))}
              </div>
              {historyGoals.length > 3 && (
                <button
                  onClick={() => {
                    haptic("selection");
                    setShowAllCompleted((v) => !v);
                  }}
                  className="mt-3 w-full rounded-2xl border border-border/40 bg-card/40 py-2.5 text-xs font-semibold text-muted-foreground transition-all hover:bg-card/70 active:scale-[0.98]"
                >
                  {showAllCompleted
                    ? t("goals.showLess", { defaultValue: "Show less" })
                    : t("goals.showMore", {
                        defaultValue: "Show more ({{n}})",
                        n: historyGoals.length - 3,
                      })}
                </button>
              )}
            </>
          )}
        </div>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="rounded-3xl">
          <DialogHeader>
            <DialogTitle>{t("goals.newGoal")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="title">{t("goals.whatsYourGoal")}</Label>
              <Input
                id="title"
                autoFocus
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />
              <p className="mt-1 text-xs text-muted-foreground">{t("goals.enterFreely")}</p>
            </div>
            <div>
              <Label htmlFor="category">
                {t("goals.category", { defaultValue: "Category" })}
              </Label>
              <Input
                id="category"
                value={newCategory}
                placeholder={t("goals.categoryPlaceholder", {
                  defaultValue: "e.g. Trading, Life, Sport",
                })}
                onChange={(e) => setNewCategory(e.target.value)}
              />
              {knownCategories.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {knownCategories.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        haptic("selection");
                        setNewCategory(newCategory === c ? "" : c);
                      }}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        newCategory === c
                          ? "border-primary/40 bg-primary/15 text-primary"
                          : "border-border/50 bg-secondary/50 text-muted-foreground hover:bg-secondary hover:text-foreground"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div>
              <Label htmlFor="days">{t("goals.targetDays")}</Label>
              <Input
                id="days"
                type="number"
                min={1}
                max={365}
                value={newDays}
                onChange={(e) => setNewDays(e.target.value)}
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {["7", "30", "60", "90"].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      haptic("selection");
                      setNewDays(d);
                    }}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      newDays === d
                        ? "border-primary/40 bg-primary/15 text-primary"
                        : "border-border/50 bg-secondary/50 text-muted-foreground hover:bg-secondary hover:text-foreground"
                    }`}
                  >
                    {d} {t("common.days")}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAddOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={addGoal}
              disabled={saving || !newTitle.trim() || !newCategory.trim()}
            >
              {t("common.add")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!editCategoryGoal}
        onOpenChange={(o) => {
          if (!o) setEditCategoryGoal(null);
        }}
      >
        <DialogContent className="rounded-3xl">
          <DialogHeader>
            <DialogTitle>{t("goals.category", { defaultValue: "Category" })}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              autoFocus
              value={editCategoryValue}
              placeholder={t("goals.categoryPlaceholder", {
                defaultValue: "e.g. Trading, Life, Sport",
              })}
              onChange={(e) => setEditCategoryValue(e.target.value)}
            />
            {knownCategories.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {knownCategories.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      haptic("selection");
                      setEditCategoryValue(c);
                    }}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      editCategoryValue === c
                        ? "border-primary/40 bg-primary/15 text-primary"
                        : "border-border/50 bg-secondary/50 text-muted-foreground hover:bg-secondary hover:text-foreground"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditCategoryGoal(null)}>
              {t("common.cancel")}
            </Button>
            <Button onClick={saveCategory} disabled={savingCategory || !editCategoryValue.trim()}>
              {t("common.save", { defaultValue: "Save" })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>

  );
}

function GoalCard({
  goal,
  expanded,
  completing,
  onToggle,
  onComplete,
  onDelete,
  onAddDays,
  onEditCategory,
}: {
  goal: UserGoal;
  expanded: boolean;
  completing: boolean;
  onToggle: () => void;
  onComplete: () => void;
  onDelete: () => void;
  onAddDays: (extra: number) => void;
  onEditCategory: () => void;
}) {
  const { t } = useTranslation();
  const created = new Date(goal.created_at).getTime();
  const elapsedDays = (Date.now() - created) / 86400000;
  const pct = Math.max(0, Math.min(100, (elapsedDays / goal.target_days) * 100));
  const daysLeft = Math.max(0, Math.ceil(goal.target_days - elapsedDays));
  const expired = elapsedDays >= goal.target_days;
  const warning = !expired && pct >= 90;
  const [confirmDelete, setConfirmDelete] = useState(false);

  const stateBg = completing
    ? "scale-[0.96] translate-y-6 border-success/60 bg-gradient-to-br from-success/30 via-success/15 to-success/5 shadow-[0_20px_60px_-15px_rgb(34_197_94/0.6)] opacity-90"
    : expired
      ? "border-destructive/60 bg-gradient-to-br from-destructive/25 via-destructive/10 to-destructive/5 backdrop-blur-xl"
      : warning
        ? "border-warning/60 bg-gradient-to-br from-warning/25 via-warning/10 to-warning/5 backdrop-blur-xl"
        : "border-border/40 bg-gradient-to-br from-card/80 via-card/60 to-card/40 backdrop-blur-xl hover:border-border/70";

  const glow = completing
    ? "bg-success/40 opacity-100"
    : expired
      ? "bg-destructive/30 opacity-100"
      : warning
        ? "bg-warning/30 opacity-100"
        : "bg-primary/20 opacity-70";

  const iconStyle = expired
    ? "bg-destructive/15 text-destructive ring-destructive/30"
    : warning
      ? "bg-warning/15 text-warning ring-warning/30"
      : "bg-primary/15 text-primary ring-primary/25";

  const barFill = expired
    ? "bg-destructive"
    : warning
      ? "bg-gradient-to-r from-warning to-warning/80"
      : "bg-gradient-to-r from-primary via-primary to-success";

  return (
    <div
      className={`group relative isolate overflow-hidden rounded-3xl [clip-path:inset(0_round_1.5rem)] border transition-all duration-700 ${stateBg}`}
    >
      <div
        className={`pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full blur-3xl transition-opacity duration-500 ${glow}`}
      />

      {completing && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div className="flex flex-col items-center gap-1 text-success animate-scale-in">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-success/30 ring-4 ring-success/40">
              <Check className="h-7 w-7" strokeWidth={3} />
            </div>
            <p className="mt-1 text-xs font-bold uppercase tracking-widest">Erledigt</p>
          </div>
        </div>
      )}

      {!(goal.category ?? "").trim() && !completing && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEditCategory();
          }}
          aria-label="Select a category"
          className="absolute right-11 top-5 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-warning/20 text-warning ring-1 ring-warning/40 transition-all active:scale-90"
        >
          <AlertCircle className="h-4 w-4" strokeWidth={2.5} />
        </button>
      )}

      <button onClick={onToggle} className="relative w-full p-5 text-left" disabled={completing}>

        <div className="flex items-center gap-3">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ring-1 ${iconStyle}`}
          >
            <Target className="h-5 w-5" strokeWidth={2.5} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-semibold tracking-tight">{goal.title}</p>
            <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
              {expired ? (
                <span className="font-semibold text-destructive">Time's up</span>
              ) : (
                <>
                  <span className="font-medium tabular-nums text-foreground/80">
                    {Math.min(goal.target_days, Math.floor(elapsedDays) + 1)}
                  </span>
                  <span>of {goal.target_days} days</span>
                </>
              )}
              <span
                className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                  expired
                    ? "bg-destructive/20 text-destructive"
                    : warning
                      ? "bg-warning/20 text-warning"
                      : "bg-secondary"
                }`}
              >
                {Math.round(pct)}%
              </span>
            </div>
          </div>
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          )}
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-secondary/60">
          <div
            className={`h-full rounded-full transition-all duration-500 ${barFill}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </button>

      {expanded && !completing && (
        <div className="animate-fade-in border-t border-border/40 p-4">
          <button
            onClick={onEditCategory}
            className="mb-3 flex w-full items-center justify-between rounded-2xl border border-border/50 bg-secondary/40 px-3 py-2.5 text-xs font-semibold text-foreground transition-all hover:bg-secondary active:scale-[0.98]"
          >
            <span className="text-muted-foreground">
              {(goal.category ?? "").trim() || "No category"}
            </span>
            <span className="flex items-center gap-1 text-primary">
              <Pencil className="h-3.5 w-3.5" />
              Category
            </span>
          </button>
          <div className="mb-3 grid grid-cols-2 gap-2">
            <div>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-success">
                {expired
                  ? t("goals.extendDeadline", { defaultValue: "Extend deadline" })
                  : t("goals.addMoreDays", { defaultValue: "Add more days" })}
              </p>
              <div className="flex gap-1.5">
                {[7, 14, 30].map((d) => (
                  <button
                    key={d}
                    onClick={() => onAddDays(d)}
                    className="flex-1 rounded-2xl border border-success/40 bg-success/10 px-2 py-2 text-xs font-semibold tabular-nums text-success transition-all hover:bg-success/20 active:scale-95"
                  >
                    +{d}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-destructive">
                {t("goals.removeDays", { defaultValue: "Remove days" })}
              </p>
              <div className="flex gap-1.5">
                {[7, 14, 30].map((d) => (
                  <button
                    key={d}
                    onClick={() => onAddDays(-d)}
                    disabled={goal.target_days <= 1}
                    className="flex-1 rounded-2xl border border-destructive/40 bg-destructive/10 px-2 py-2 text-xs font-semibold tabular-nums text-destructive transition-all hover:bg-destructive/20 active:scale-95 disabled:opacity-40"
                  >
                    −{d}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {expired ? (
            <SwipeDeleteBar onConfirm={onDelete} />
          ) : (
            <>
              <SwipeCompleteBar onConfirm={onComplete} />
              <div className="mt-3 flex justify-end">
                <button
                  onClick={() => setConfirmDelete(true)}
                  className="flex h-9 w-9 items-center justify-center rounded-2xl bg-destructive/15 text-destructive transition-all hover:bg-destructive/25 active:scale-90"
                  aria-label="Delete goal"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </>
          )}
        </div>
      )}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent className="rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete goal?</AlertDialogTitle>
            <AlertDialogDescription>
              "{goal.title}" will be permanently removed. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={onDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function HistoryGoalRow({ goal }: { goal: UserGoal }) {
  const isSuccess = !!goal.completed_at;
  const archivedAt = goal.archived_at ? new Date(goal.archived_at) : null;
  const createdAt = new Date(goal.created_at);
  const elapsedDays = archivedAt
    ? Math.max(1, Math.ceil((archivedAt.getTime() - createdAt.getTime()) / 86400000))
    : 0;
  return (
    <div
      className={`animate-fade-in group flex items-center gap-3 rounded-2xl border px-4 py-3 ${
        isSuccess
          ? "border-success/20 bg-gradient-to-r from-success/10 to-transparent"
          : "border-destructive/20 bg-gradient-to-r from-destructive/10 to-transparent"
      }`}
    >
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ring-1 ${
          isSuccess
            ? "bg-success/20 text-success ring-success/30"
            : "bg-destructive/20 text-destructive ring-destructive/30"
        }`}
      >
        {isSuccess ? (
          <Check className="h-4 w-4" strokeWidth={3} />
        ) : (
          <Trash2 className="h-4 w-4" strokeWidth={2.5} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p
          className={`truncate text-sm font-semibold ${isSuccess ? "line-through decoration-success/40" : ""}`}
        >
          {goal.title}
        </p>
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
          {isSuccess
            ? `Completed in ${elapsedDays}/${goal.target_days} days`
            : `Expired — ${elapsedDays}/${goal.target_days} days`}
        </p>
      </div>
    </div>
  );
}

function MissionCard({
  title,
  daysLeft,
  targetDays,
  pct,
  expanded,
  onToggle,
  onComplete,
}: {
  title: string;
  daysLeft: number;
  targetDays: number;
  pct: number;
  expanded: boolean;
  onToggle: () => void;
  onComplete: () => void;
}) {
  const urgent = pct >= 80;
  return (
    <div className="overflow-hidden rounded-3xl border border-border/40 bg-card/60 backdrop-blur-xl transition-all duration-300">
      <button onClick={onToggle} className="w-full p-5 text-left">
        <div className="flex items-center justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <p className="text-[10px] uppercase tracking-widest text-primary/80">Your Mission</p>
            </div>
            <p className="mt-1 truncate text-base font-semibold">{title}</p>
            {targetDays > 0 && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                {Math.min(targetDays, Math.max(1, targetDays - daysLeft + 1))} of {targetDays} days
              </p>
            )}
          </div>
          {expanded ? (
            <ChevronUp className="ml-3 h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="ml-3 h-4 w-4 text-muted-foreground" />
          )}
        </div>
        {targetDays > 0 && (
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                urgent
                  ? "bg-gradient-to-r from-primary to-destructive"
                  : "bg-gradient-to-r from-primary to-success"
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        )}
      </button>

      {expanded && (
        <div className="animate-fade-in border-t border-border/40 p-4">
          <SwipeCompleteBar onConfirm={onComplete} />
        </div>
      )}
    </div>
  );
}

function SwipeCompleteBar({ onConfirm }: { onConfirm: () => void }) {
  const { t } = useTranslation();
  const [dx, setDx] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const startX = useRef<number | null>(null);
  const ref = useRef<HTMLDivElement | null>(null);
  const widthRef = useRef(0);
  const THRESHOLD = 0.7;

  useEffect(() => {
    if (ref.current) widthRef.current = ref.current.offsetWidth;
  }, []);

  const onDown = (x: number) => {
    startX.current = x;
    if (ref.current) widthRef.current = ref.current.offsetWidth;
  };
  const onMove = (x: number) => {
    if (startX.current === null) return;
    setDx(Math.max(0, Math.min(widthRef.current, x - startX.current)));
  };
  const onUp = () => {
    if (startX.current === null) return;
    const p = dx / Math.max(1, widthRef.current);
    if (p >= THRESHOLD) {
      setConfirmed(true);
      setDx(widthRef.current);
      setTimeout(() => onConfirm(), 350);
    } else {
      setDx(0);
    }
    startX.current = null;
  };

  const pct = widthRef.current ? dx / widthRef.current : 0;
  const reached = pct >= THRESHOLD;
  const knob = 56;

  return (
    <div
      ref={ref}
      className={`relative h-14 overflow-hidden rounded-2xl border border-success/30 bg-gradient-to-r from-success/10 to-success/20 transition-transform ${confirmed ? "scale-105 shadow-[0_0_60px_-5px_rgb(34_197_94/0.6)]" : ""}`}
      style={{ touchAction: "none" }}
      onTouchStart={(e) => onDown(e.touches[0].clientX)}
      onTouchMove={(e) => onMove(e.touches[0].clientX)}
      onTouchEnd={onUp}
      onMouseDown={(e) => onDown(e.clientX)}
      onMouseMove={(e) => {
        if (startX.current !== null) onMove(e.clientX);
      }}
      onMouseUp={onUp}
      onMouseLeave={() => {
        if (startX.current !== null) onUp();
      }}
    >
      <div
        className="pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r from-success/50 to-success/80"
        style={{
          width: `${pct * 100}%`,
          transition: startX.current === null ? "width 350ms ease-out" : "none",
        }}
      />
      <div className="shimmer pointer-events-none absolute inset-0" />
      <div className="relative flex h-full items-center justify-center select-none pl-14 text-success">
        {reached ? (
          <div className="flex items-center gap-2">
            <Check className="h-5 w-5 animate-scale-in" strokeWidth={3} />
            <p className="text-sm font-bold uppercase tracking-wider">{t("goals.madeIt")}</p>
          </div>
        ) : (
          <p className="text-sm font-bold uppercase tracking-wider">{t("goals.swipeFinish")}</p>
        )}
      </div>
      <div
        className="absolute top-1 bottom-1 flex items-center justify-center rounded-xl bg-success text-success-foreground shadow-lg"
        style={{
          width: knob,
          left: 4,
          transform: `translateX(${dx}px)`,
          transition: startX.current === null ? "transform 350ms ease-out" : "none",
          maxWidth: `calc(100% - 8px)`,
        }}
      >
        <Check className="h-5 w-5" strokeWidth={3} />
      </div>
    </div>
  );
}

function SwipeDeleteBar({ onConfirm }: { onConfirm: () => void }) {
  const { t } = useTranslation();
  const [dx, setDx] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const startX = useRef<number | null>(null);
  const ref = useRef<HTMLDivElement | null>(null);
  const widthRef = useRef(0);
  const THRESHOLD = 0.7;

  useEffect(() => {
    if (ref.current) widthRef.current = ref.current.offsetWidth;
  }, []);

  const onDown = (x: number) => {
    startX.current = x;
    if (ref.current) widthRef.current = ref.current.offsetWidth;
  };
  const onMove = (x: number) => {
    if (startX.current === null) return;
    setDx(Math.max(0, Math.min(widthRef.current, x - startX.current)));
  };
  const onUp = () => {
    if (startX.current === null) return;
    const p = dx / Math.max(1, widthRef.current);
    if (p >= THRESHOLD) {
      setConfirmed(true);
      setDx(widthRef.current);
      setTimeout(() => onConfirm(), 350);
    } else {
      setDx(0);
    }
    startX.current = null;
  };

  const pct = widthRef.current ? dx / widthRef.current : 0;
  const reached = pct >= THRESHOLD;
  const knob = 56;

  return (
    <div
      ref={ref}
      className={`relative h-14 overflow-hidden rounded-2xl border border-destructive/30 bg-gradient-to-r from-destructive/10 to-destructive/20 transition-transform ${confirmed ? "scale-105 shadow-[0_0_60px_-5px_rgb(239_68_68/0.6)]" : ""}`}
      style={{ touchAction: "none" }}
      onTouchStart={(e) => onDown(e.touches[0].clientX)}
      onTouchMove={(e) => onMove(e.touches[0].clientX)}
      onTouchEnd={onUp}
      onMouseDown={(e) => onDown(e.clientX)}
      onMouseMove={(e) => {
        if (startX.current !== null) onMove(e.clientX);
      }}
      onMouseUp={onUp}
      onMouseLeave={() => {
        if (startX.current !== null) onUp();
      }}
    >
      <div
        className="pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r from-destructive/50 to-destructive/80"
        style={{
          width: `${pct * 100}%`,
          transition: startX.current === null ? "width 350ms ease-out" : "none",
        }}
      />
      <div className="relative flex h-full items-center justify-center select-none text-destructive">
        {reached ? (
          <div className="flex items-center gap-2">
            <Trash2 className="h-5 w-5 animate-scale-in" strokeWidth={2.5} />
            <p className="text-sm font-bold uppercase tracking-wider">{t("checklists.deleted")}</p>
          </div>
        ) : (
          <p className="text-sm font-bold uppercase tracking-wider">
            {t("checklists.swipeDelete")}
          </p>
        )}
      </div>
      <div
        className="absolute top-1 bottom-1 flex items-center justify-center rounded-xl bg-destructive text-destructive-foreground shadow-lg"
        style={{
          width: knob,
          left: 4,
          transform: `translateX(${dx}px)`,
          transition: startX.current === null ? "transform 350ms ease-out" : "none",
          maxWidth: `calc(100% - 8px)`,
        }}
      >
        <Trash2 className="h-5 w-5" strokeWidth={2.5} />
      </div>
    </div>
  );
}

// ===================== Daily Tab =====================

function todayKey(d = new Date()): string {
  return d.toLocaleDateString("en-CA"); // YYYY-MM-DD local
}
function isWeekend(d: Date): boolean {
  const day = d.getDay();
  return day === 0 || day === 6;
}
function periodStart(freq: ResetFrequency, ref = new Date()): Date {
  const d = new Date(ref);
  d.setHours(0, 0, 0, 0);
  if (freq === "daily") return d;
  if (freq === "weekly") {
    // Monday as start of week
    const day = d.getDay(); // 0=Sun..6=Sat
    const offset = (day + 6) % 7; // days since Monday
    d.setDate(d.getDate() - offset);
    return d;
  }
  // monthly
  d.setDate(1);
  return d;
}

/**
 * Streak: counts consecutive weekdays (Mon-Fri) where the user has completed
 * every active daily task. Weekends are skipped (don't break, don't add).
 */
export function computeDailyStreak(
  completionsByDate: Map<string, Set<string>>,
  activeTaskIds: string[],
): number {
  if (activeTaskIds.length === 0) return 0;
  let streak = 0;
  const cursor = new Date();
  // start from today; if today is weekend, walk back to last weekday
  for (let i = 0; i < 400; i++) {
    if (isWeekend(cursor)) {
      cursor.setDate(cursor.getDate() - 1);
      continue;
    }
    const key = todayKey(cursor);
    const done = completionsByDate.get(key) ?? new Set<string>();
    const allDone = activeTaskIds.every((id) => done.has(id));
    // A day (including today) only counts once every item is checked off.
    if (allDone) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      if (i === 0) {
        cursor.setDate(cursor.getDate() - 1);
        continue;
      }
      break;
    }
  }
  return streak;
}

type StreakItem = { id: string; created_at?: string | null };

/** Items that already existed on the given date key (newly added items must
 *  never invalidate past days of an existing streak). */
function activeIdsOn(items: StreakItem[], dateKey: string): string[] {
  return items
    .filter((i) => !i.created_at || todayKey(new Date(i.created_at)) <= dateKey)
    .map((i) => i.id);
}

function periodRange(freq: ResetFrequency, ref: Date) {
  const start = periodStart(freq, ref);
  const end = new Date(start);
  if (freq === "weekly") end.setDate(end.getDate() + 7);
  else end.setMonth(end.getMonth() + 1);
  return { startKey: todayKey(start), endKey: todayKey(end), start };
}

function doneIdsInRange(
  byDate: Map<string, Set<string>>,
  ids: string[],
  startKey: string,
  endKey: string,
) {
  const done = new Set<string>();
  byDate.forEach((set, dateKey) => {
    if (dateKey >= startKey && dateKey < endKey) {
      set.forEach((id) => {
        if (ids.includes(id)) done.add(id);
      });
    }
  });
  return done;
}

/**
 * Per-group streak. For daily lists: consecutive weekdays where every item
 * that existed on that day has a completion. For weekly/monthly lists:
 * consecutive periods where every item has at least one completion inside
 * that period.
 */
function computeGroupStreak(
  byDate: Map<string, Set<string>>,
  items: StreakItem[],
  freq: ResetFrequency,
): number {
  if (items.length === 0) return 0;

  let streak = 0;
  if (freq === "daily") {
    const cursor = new Date();
    for (let i = 0; i < 400; i++) {
      if (isWeekend(cursor)) {
        cursor.setDate(cursor.getDate() - 1);
        continue;
      }
      const key = todayKey(cursor);
      const ids = activeIdsOn(items, key);
      if (ids.length === 0) break; // list did not exist yet
      const done = byDate.get(key) ?? new Set<string>();
      const allDone = ids.every((id) => done.has(id));
      if (allDone) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
      } else if (i === 0) {
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  }

  let cursor = new Date();
  for (let i = 0; i < 200; i++) {
    const { startKey, endKey, start } = periodRange(freq, cursor);
    const ids = activeIdsOn(items, endKey);
    if (ids.length === 0) break;
    const done = doneIdsInRange(byDate, ids, startKey, endKey);
    const allDone = ids.every((id) => done.has(id));
    if (allDone) {
      streak += 1;
    } else if (i !== 0) {
      break;
    }
    cursor = new Date(start);
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export type StreakMiss = { date: string; streak: number };

/**
 * Every time the streak was broken since the first completion: returns the
 * date of the missed period and how many flames were lost. The current
 * period is ignored. Newest first.
 */
function computeGroupMisses(
  byDate: Map<string, Set<string>>,
  items: StreakItem[],
  freq: ResetFrequency,
): StreakMiss[] {
  if (items.length === 0) return [];
  const allIds = items.map((i) => i.id);

  const doneDates: string[] = [];
  byDate.forEach((set, dateKey) => {
    if (allIds.some((id) => set.has(id))) doneDates.push(dateKey);
  });
  if (doneDates.length === 0) return [];
  doneDates.sort();
  const first = doneDates[0];

  const misses: StreakMiss[] = [];
  let running = 0;

  if (freq === "daily") {
    const cursor = new Date(`${first}T00:00:00`);
    const todayK = todayKey();
    for (let i = 0; i < 400; i++) {
      const key = todayKey(cursor);
      if (key >= todayK) break;
      if (!isWeekend(cursor)) {
        const ids = activeIdsOn(items, key);
        if (ids.length > 0) {
          const done = byDate.get(key) ?? new Set<string>();
          if (ids.every((id) => done.has(id))) {
            running += 1;
          } else if (running > 0) {
            // A streak can only be lost when at least one flame existed.
            misses.push({ date: key, streak: running });
            running = 0;
          }
        }
      }
      cursor.setDate(cursor.getDate() + 1);
    }
    return misses.reverse();
  }

  const currentStart = todayKey(periodStart(freq));
  let cursor = periodStart(freq, new Date(`${first}T00:00:00`));
  for (let i = 0; i < 200; i++) {
    const { startKey, endKey } = periodRange(freq, cursor);
    if (startKey >= currentStart) break;
    const ids = activeIdsOn(items, endKey);
    if (ids.length > 0) {
      const done = doneIdsInRange(byDate, ids, startKey, endKey);
      if (ids.every((id) => done.has(id))) {
        running += 1;
      } else if (running > 0) {
        misses.push({ date: startKey, streak: running });
        running = 0;
      }
    }
    cursor = new Date(`${endKey}T00:00:00`);
  }
  return misses.reverse();
}

export function DailyTab({
  filterFreq = "all",
  onEditList,
}: { filterFreq?: "all" | ResetFrequency; onEditList?: (listId: string) => void } = {}) {
  const qc = useQueryClient();
  const { t } = useTranslation();
  const today = todayKey();
  const [activeIndex, setActiveIndex] = useState(0);

  const { data: tasks = [] } = useQuery({
    queryKey: ["daily_tasks"],
    queryFn: async (): Promise<DailyTask[]> => {
      const { data } = await supabase
        .from("daily_tasks")
        .select("*")
        .is("archived_at", null)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });
      return (data ?? []) as DailyTask[];
    },
  });

  const { data: completions = [] } = useQuery({
    queryKey: ["daily_completions"],
    queryFn: async (): Promise<DailyCompletion[]> => {
      const since = new Date();
      since.setDate(since.getDate() - 120);
      const { data } = await supabase
        .from("daily_completions")
        .select("id, task_id, completed_date")
        .gte("completed_date", todayKey(since));
      return (data ?? []) as DailyCompletion[];
    },
  });

  const visibleTasks =
    filterFreq === "all"
      ? tasks
      : tasks.filter((t) => (t.reset_frequency ?? "daily") === filterFreq);

  // Build per-task period-done map. A task counts as "done" if there is any
  // completion on or after the start of its list's current reset period.
  const taskFreq = new Map<string, ResetFrequency>();
  for (const tk of visibleTasks)
    taskFreq.set(tk.id, (tk.reset_frequency as ResetFrequency) ?? "daily");
  const periodStartKey: Record<ResetFrequency, string> = {
    daily: todayKey(periodStart("daily")),
    weekly: todayKey(periodStart("weekly")),
    monthly: todayKey(periodStart("monthly")),
  };
  const periodDone = new Set<string>();
  for (const c of completions) {
    const freq = taskFreq.get(c.task_id) ?? "daily";
    if (c.completed_date >= periodStartKey[freq]) periodDone.add(c.task_id);
  }

  const byDate = new Map<string, Set<string>>();
  for (const c of completions) {
    if (!byDate.has(c.completed_date)) byDate.set(c.completed_date, new Set());
    byDate.get(c.completed_date)!.add(c.task_id);
  }
  const dailyTaskIds = tasks
    .filter((t) => (t.reset_frequency ?? "daily") === "daily")
    .map((t) => t.id);
  const streak = computeDailyStreak(byDate, dailyTaskIds);

  const toggleTask = async (taskId: string, done: boolean) => {
    haptic("selection");
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const freq = taskFreq.get(taskId) ?? "daily";
    const startKey = periodStartKey[freq];
    if (done) {
      const ids = completions
        .filter((c) => c.task_id === taskId && c.completed_date >= startKey)
        .map((c) => c.id);
      if (ids.length > 0) {
        await supabase.from("daily_completions").delete().in("id", ids);
      }
    } else {
      await supabase.from("daily_completions").insert({
        user_id: user.id,
        task_id: taskId,
        completed_date: today,
      });
    }
    qc.invalidateQueries({ queryKey: ["daily_completions"] });
  };

  const deleteTask = async (id: string) => {
    haptic("selection");
    await supabase
      .from("daily_tasks")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", id);
    qc.invalidateQueries({ queryKey: ["daily_tasks"] });
    qc.invalidateQueries({ queryKey: ["daily_tasks_all"] });
  };

  const deleteList = async (listId: string) => {
    haptic("selection");
    await supabase
      .from("daily_tasks")
      .update({ archived_at: new Date().toISOString() })
      .eq("list_id", listId);
    qc.invalidateQueries({ queryKey: ["daily_tasks"] });
    qc.invalidateQueries({ queryKey: ["daily_tasks_all"] });
  };

  const completeItems = async (items: DailyTask[]) => {
    if (items.length === 0) return;
    haptic("success");
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const missing = items.filter((t) => !periodDone.has(t.id));
    if (missing.length === 0) return;
    const rows = missing.map((t) => ({
      user_id: user.id,
      task_id: t.id,
      completed_date: today,
    }));
    await supabase.from("daily_completions").insert(rows);
    qc.invalidateQueries({ queryKey: ["daily_completions"] });
  };

  // Group tasks by list_id (null = legacy standalone items)
  const groups: {
    listId: string | null;
    title: string | null;
    freq: ResetFrequency;
    items: DailyTask[];
  }[] = [];
  const groupMap = new Map<string, number>();
  for (const t of visibleTasks) {
    const key = t.list_id ?? `__solo_${t.id}`;
    if (groupMap.has(key)) {
      groups[groupMap.get(key)!].items.push(t);
    } else {
      groupMap.set(key, groups.length);
      groups.push({
        listId: t.list_id,
        title: t.list_title,
        freq: (t.reset_frequency as ResetFrequency) ?? "daily",
        items: [t],
      });
    }
  }

  // Sort: daily → weekly → monthly, and inside each group most flames first
  const freqRank: Record<ResetFrequency, number> = { daily: 0, weekly: 1, monthly: 2 };
  const streakOf = new Map<string, number>();
  for (const g of groups) {
    streakOf.set(
      g.listId ?? `__solo_${g.items[0]?.id}`,
      computeGroupStreak(byDate, g.items, g.freq),
    );
  }
  groups.sort((a, b) => {
    const fr = freqRank[a.freq] - freqRank[b.freq];
    if (fr !== 0) return fr;
    const sa = streakOf.get(a.listId ?? `__solo_${a.items[0]?.id}`) ?? 0;
    const sb = streakOf.get(b.listId ?? `__solo_${b.items[0]?.id}`) ?? 0;
    return sb - sa;
  });

  const safeIndex = Math.min(activeIndex, Math.max(0, groups.length - 1));
  const activeGroup = groups[safeIndex];
  const activeStreak = activeGroup
    ? computeGroupStreak(byDate, activeGroup.items, activeGroup.freq)
    : 0;
  const activeMisses = activeGroup
    ? computeGroupMisses(byDate, activeGroup.items, activeGroup.freq)
    : [];
  const activeDone = activeGroup
    ? activeGroup.items.filter((it) => periodDone.has(it.id)).length
    : 0;
  const activePct =
    activeGroup && activeGroup.items.length > 0
      ? Math.round((activeDone / activeGroup.items.length) * 100)
      : 0;
  // Last 7 days completion dots for the active daily list
  const weekDots =
    activeGroup && (activeGroup.freq ?? "daily") === "daily"
      ? Array.from({ length: 7 }, (_, i) => {
          const d = new Date();
          d.setDate(d.getDate() - (6 - i));
          const key = todayKey(d);
          const done =
            activeGroup.items.length > 0 &&
            activeGroup.items.every((it) => byDate.get(key)?.has(it.id));
          return { key, done, isToday: i === 6 };
        })
      : null;

  return (
    <div className="space-y-3">
      {/* Streak header — per checklist */}
      <div className="relative isolate flex items-center justify-between overflow-hidden rounded-2xl [clip-path:inset(0_round_1rem)] border border-teal-500/30 bg-gradient-to-br from-teal-600/30 via-emerald-500/10 to-transparent p-3.5 shadow-[0_10px_40px_-10px_rgba(20,184,166,0.45)]">
        <div className="shimmer pointer-events-none absolute inset-0" />
        <div className="relative min-w-0 flex-1">
          <p className="truncate text-[10px] uppercase tracking-widest text-teal-200/80">
            {activeGroup ? (activeGroup.title ?? t("checklists.streak")) : t("checklists.streak")}
          </p>
          <div className="mt-0.5 flex items-baseline gap-2">
            <p className="text-3xl font-black tabular-nums text-white">{activeStreak}</p>
            <p className="text-xs text-muted-foreground">
              {activeStreak === 1 ? t("checklists.day") : t("checklists.days")}
              {activeGroup
                ? ` · ${t(`checklists.freq.${activeGroup.freq}`, { defaultValue: activeGroup.freq })}`
                : ""}
            </p>
          </div>
          {activeGroup && (
            <div className="mt-2">
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <span>{t("checklists.done", { defaultValue: "Done" })}</span>
                <span className="tabular-nums text-teal-200">
                  {activeDone}/{activeGroup.items.length}
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-teal-400 to-emerald-300 transition-all duration-500"
                  style={{ width: `${activePct}%` }}
                />
              </div>
            </div>
          )}
          {weekDots && (
            <div className="mt-2 flex items-center gap-1.5">
              {weekDots.map((d) => (
                <div
                  key={d.key}
                  title={d.key}
                  className={`h-1.5 flex-1 rounded-full transition-all ${
                    d.done
                      ? "bg-teal-300 shadow-[0_0_6px_rgba(45,212,191,0.6)]"
                      : d.isToday
                        ? "bg-white/25 ring-1 ring-teal-300/50"
                        : "bg-white/10"
                  }`}
                />
              ))}
            </div>
          )}
          {activeMisses.length > 0 && (
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  onClick={() => haptic("selection")}
                  className="mt-1.5 flex items-center gap-1.5 rounded-full border border-destructive/30 bg-destructive/10 px-2.5 py-1 text-[10px] font-semibold text-destructive transition-all active:scale-95"
                >
                  <AlertCircle className="h-3 w-3" />
                  <span className="tabular-nums">{activeMisses.length}×</span>
                  <span className="normal-case tracking-normal">
                    {t("checklists.streakLost", { defaultValue: "streak lost" })}
                  </span>
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="start"
                className="max-h-64 w-64 overflow-y-auto rounded-2xl border-border/40 bg-card/95 p-2 backdrop-blur-xl"
              >
                <p className="px-2 pb-1 text-[10px] uppercase tracking-widest text-muted-foreground">
                  {t("checklists.streakLostHistory", { defaultValue: "Lost streaks" })}
                </p>
                <div className="space-y-1">
                  {activeMisses.map((m) => (
                    <div
                      key={m.date}
                      className="flex items-center justify-between rounded-xl bg-secondary/40 px-3 py-2"
                    >
                      <span className="text-xs font-medium tabular-nums">
                        {new Date(`${m.date}T00:00:00`).toLocaleDateString(undefined, {
                          day: "2-digit",
                          month: "2-digit",
                          year: "2-digit",
                        })}
                      </span>
                      <span className="flex items-center gap-1 text-xs font-semibold text-teal-300 tabular-nums">
                        <Flame className="h-3 w-3" />
                        {m.streak}
                      </span>
                    </div>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          )}
        </div>

        {(() => {
          const lit = activeStreak > 0;
          // Stage 0 = day 1, then one stage every 2 days, capped at stage 9.
          const stage = lit ? Math.min(9, Math.floor((activeStreak - 1) / 2)) : 0;
          const intensity = stage / 9;
          const scale = 0.6 + intensity * 0.4;
          return (
            <div className="relative mr-0 ml-4 h-14 w-14 shrink-0 translate-x-2">
              {lit && (
                <div className="flame-halo absolute -inset-2 rounded-full bg-teal-400/25 blur-lg" />
              )}
              {lit && (
                <>
                  <span
                    className="flame-ember absolute bottom-1 left-1/2 h-1 w-1 rounded-full bg-teal-200"
                    style={{ "--drift": "-6px", animationDelay: "0s" } as React.CSSProperties}
                  />
                  <span
                    className="flame-ember absolute bottom-1 left-1/2 h-0.5 w-0.5 rounded-full bg-emerald-200"
                    style={{ "--drift": "7px", animationDelay: "0.9s" } as React.CSSProperties}
                  />
                  <span
                    className="flame-ember absolute bottom-1 left-1/2 h-1 w-1 rounded-full bg-teal-300"
                    style={{ "--drift": "2px", animationDelay: "1.5s" } as React.CSSProperties}
                  />
                </>
              )}
              <svg
                viewBox="0 0 48 64"
                className={`relative h-full w-full ${lit ? "flame-anim" : ""}`}
                aria-hidden
                style={
                  lit
                    ? {
                        filter: `drop-shadow(0 2px 10px rgba(20,184,166,${0.45 + intensity * 0.3})) drop-shadow(0 6px 20px rgba(13,148,136,${0.3 + intensity * 0.3}))`,
                      }
                    : undefined
                }
              >
                <defs>
                  <linearGradient id="flameOuter" x1="50%" y1="0%" x2="50%" y2="100%">
                    <stop offset="0%" stopColor="#0f9d76" />
                    <stop offset="55%" stopColor="#0e9f7e" />
                    <stop offset="100%" stopColor="#0b7d63" />
                  </linearGradient>
                  <linearGradient id="flameMid" x1="50%" y1="10%" x2="50%" y2="100%">
                    <stop offset="0%" stopColor="#2dd4bf" />
                    <stop offset="100%" stopColor="#14b8a6" />
                  </linearGradient>
                  <linearGradient id="flameInner" x1="50%" y1="20%" x2="50%" y2="100%">
                    <stop offset="0%" stopColor="#a7f3ea" />
                    <stop offset="100%" stopColor="#e6fffb" />
                  </linearGradient>
                </defs>

                <g transform={`translate(24 62) scale(${scale}) translate(-24 -62)`}>
                  {/* side tongues appear as the streak grows */}
                  {lit && stage >= 3 && (
                    <path
                      d="M13 40 C 8 46, 7 52, 10 58 C 6 52, 4 44, 9 36 C 9 39, 11 40, 13 40 Z"
                      fill="url(#flameOuter)"
                    />
                  )}
                  {lit && stage >= 3 && (
                    <path
                      d="M35 40 C 40 46, 41 52, 38 58 C 42 52, 44 44, 39 36 C 39 39, 37 40, 35 40 Z"
                      fill="url(#flameOuter)"
                    />
                  )}
                  {lit && stage >= 6 && (
                    <path
                      d="M9 30 C 4 36, 3 44, 6 50 C 2 42, 1 32, 7 25 C 7 28, 8 30, 9 30 Z"
                      fill="url(#flameOuter)"
                      opacity={0.9}
                    />
                  )}
                  {lit && stage >= 6 && (
                    <path
                      d="M39 30 C 44 36, 45 44, 42 50 C 46 42, 47 32, 41 25 C 41 28, 40 30, 39 30 Z"
                      fill="url(#flameOuter)"
                      opacity={0.9}
                    />
                  )}

                  {/* outer flame body */}
                  <path
                    d="M24 3 C 30 14, 42 22, 42 38 C 42 52, 34 61, 24 61 C 14 61, 6 52, 6 38 C 6 26, 14 22, 18 12 C 20 18, 22 14, 24 3 Z"
                    fill={lit ? "url(#flameOuter)" : "hsl(var(--muted) / 0.35)"}
                  />
                  {/* mid flame */}
                  {lit && (
                    <path
                      d="M24 14 C 28 24, 36 30, 36 42 C 36 53, 30 59, 24 59 C 18 59, 12 53, 12 42 C 12 33, 18 29, 21 21 C 22 26, 23 22, 24 14 Z"
                      fill="url(#flameMid)"
                    />
                  )}
                  {/* bright core */}
                  {lit && (
                    <path
                      d="M24 28 C 27 35, 32 38, 32 46 C 32 53, 28 58, 24 58 C 20 58, 16 53, 16 46 C 16 41, 20 38, 22 33 C 23 36, 23 34, 24 28 Z"
                      fill="url(#flameInner)"
                    />
                  )}
                </g>
              </svg>
            </div>
          );
        })()}
      </div>

      {/* Task list */}
      {visibleTasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/50 bg-card/30 p-6 text-center">
          <button
            type="button"
            onClick={() => {
              haptic("selection");
              window.dispatchEvent(new CustomEvent("open-new-checklist"));
            }}
            className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 transition-all active:scale-95"
            aria-label={t("checklists.add", { defaultValue: "Add checklist" })}
          >
            <Plus className="h-6 w-6" strokeWidth={2.5} />
          </button>
          <p className="text-sm font-semibold text-foreground/90">{t("checklists.empty")}</p>
          <p className="mt-1 text-xs text-muted-foreground">{t("checklists.emptyHint")}</p>
        </div>
      ) : (
        <ChecklistCarousel
          groups={groups}
          todayDone={periodDone}
          byDate={byDate}
          index={safeIndex}
          onIndexChange={setActiveIndex}
          onToggle={toggleTask}
          onDeleteTask={deleteTask}
          onDeleteList={deleteList}
          onEditList={onEditList}
          onCompleteGroup={completeItems}
        />
      )}
    </div>
  );
}

type ChecklistGroup = {
  listId: string | null;
  title: string | null;
  freq: ResetFrequency;
  items: DailyTask[];
};

function ChecklistCarousel({
  groups,
  todayDone,
  byDate,
  index,
  onIndexChange,
  onToggle,
  onDeleteTask,
  onDeleteList,
  onEditList,
  onCompleteGroup,
}: {
  groups: ChecklistGroup[];
  todayDone: Set<string>;
  byDate: Map<string, Set<string>>;
  index: number;
  onIndexChange: (i: number) => void;
  onToggle: (id: string, done: boolean) => void;
  onDeleteTask: (id: string) => void;
  onDeleteList: (id: string) => void;
  onEditList?: (id: string) => void;
  onCompleteGroup: (items: DailyTask[]) => void;
}) {
  const { t } = useTranslation();

  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  useEffect(() => {
    if (index >= groups.length) onIndexChange(Math.max(0, groups.length - 1));
  }, [groups.length, index, onIndexChange]);

  const multi = groups.length > 1;

  useEffect(() => {
    if (!multi) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        haptic("selection");
        onIndexChange(Math.min(groups.length - 1, index + 1));
      } else if (e.key === "ArrowLeft") {
        haptic("selection");
        onIndexChange(Math.max(0, index - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [multi, groups.length, index, onIndexChange]);

  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = touchStartY.current !== null ? e.changedTouches[0].clientY - touchStartY.current : 0;
    touchStartX.current = null;
    touchStartY.current = null;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) return;
    if (dx < 0) {
      haptic("selection");
      onIndexChange(Math.min(groups.length - 1, index + 1));
    } else {
      haptic("selection");
      onIndexChange(Math.max(0, index - 1));
    }
  };

  const renderGroup = (g: ChecklistGroup, gi: number) => {
    const allItemsDone = g.items.every((it) => todayDone.has(it.id));
    // Density: shrink text/padding when many items are stacked so users
    // don't have to scroll through a long list.
    const count = g.items.length;
    const dense = count > 5;
    const veryDense = count > 8;
    const itemPad = veryDense ? "px-3 py-1.5" : dense ? "p-2.5" : "p-3";
    const itemText = veryDense ? "text-[11px]" : dense ? "text-xs" : "text-sm";
    const boxSize = veryDense ? "h-5 w-5" : dense ? "h-6 w-6" : "h-7 w-7";
    const boxIcon = veryDense ? "h-3 w-3" : dense ? "h-3.5 w-3.5" : "h-4 w-4";
    const gap = veryDense ? "gap-2" : "gap-3";
    const spacing = veryDense ? "space-y-1" : dense ? "space-y-1.5" : "space-y-2";
    const freqLabel = t(`checklists.freq.${g.freq}`, { defaultValue: g.freq });
    const groupStreak = computeGroupStreak(byDate, g.items, g.freq);
    return (
      <div
        key={g.listId ?? `solo-${gi}`}
        className={`relative overflow-hidden rounded-2xl border p-3.5 transition-all ${
          allItemsDone
            ? "border-success/50 bg-success/10 shadow-[0_0_45px_-10px_rgb(34_197_94/0.4)]"
            : "border-border/40 bg-card/60"
        }`}
      >
        {allItemsDone && <div className="shimmer pointer-events-none absolute inset-0" />}
        {/* Header: title + per-list streak */}
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <p className="truncate text-sm font-bold tracking-tight">
              {g.title ?? t("checklists.title")}
            </p>
            <span className="shrink-0 rounded-full bg-secondary/60 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {freqLabel}
            </span>
          </div>
          {g.listId && onEditList && (
            <button
              type="button"
              onClick={() => {
                haptic("selection");
                onEditList(g.listId!);
              }}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary ring-1 ring-primary/40 transition-all hover:bg-primary/25 active:scale-90"
              aria-label={t("common.edit", { defaultValue: "Edit" })}
            >
              <Pencil className="h-4 w-4" strokeWidth={2.5} />
            </button>
          )}

          {g.listId && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-destructive/15 text-destructive ring-1 ring-destructive/40 transition-all hover:bg-destructive/25 active:scale-90"
                  aria-label="Delete list"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={2.5} />
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent className="rounded-3xl">
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    {t("checklists.deleteConfirmTitle", { defaultValue: "Delete checklist?" })}
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    {t("checklists.deleteConfirmDesc", {
                      defaultValue: "This checklist and all its items will be permanently removed.",
                    })}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => onDeleteList(g.listId!)}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    {t("common.delete", { defaultValue: "Delete" })}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>

        {/* Progress bar */}
        <div className="mb-2.5 flex items-center gap-2">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-secondary/60">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                allItemsDone ? "bg-success" : "bg-gradient-to-r from-primary to-teal-300"
              }`}
              style={{
                width: `${g.items.length ? (g.items.filter((it) => todayDone.has(it.id)).length / g.items.length) * 100 : 0}%`,
              }}
            />
          </div>
          <span
            className={`text-[10px] font-bold tabular-nums ${
              allItemsDone ? "text-success" : "text-muted-foreground"
            }`}
          >
            {g.items.filter((it) => todayDone.has(it.id)).length}/{g.items.length}
          </span>
        </div>

        <div className={spacing}>
          {g.items.map((tsk) => {
            const done = todayDone.has(tsk.id);
            return (
              <div
                key={tsk.id}
                onClick={() => onToggle(tsk.id, done)}
                role="button"
                tabIndex={0}
                className={`group flex cursor-pointer items-center ${gap} rounded-2xl border ${itemPad} transition-all active:scale-[0.99] ${
                  done
                    ? "border-success/40 bg-success/10"
                    : "border-border/30 bg-card/40 hover:border-primary/40"
                }`}
              >
                <div
                  className={`flex ${boxSize} shrink-0 items-center justify-center rounded-full border-2 transition-all ${
                    done
                      ? "border-success bg-success text-success-foreground"
                      : "border-border/60 bg-transparent"
                  }`}
                  aria-label={done ? "Mark undone" : "Mark done"}
                >
                  {done && <Check className={`${boxIcon} animate-scale-in`} strokeWidth={3} />}
                </div>
                <p
                  className={`min-w-0 flex-1 truncate ${itemText} font-medium ${done ? "text-muted-foreground line-through" : ""}`}
                >
                  {tsk.title}
                </p>
                {!g.listId && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteTask(tsk.id);
                    }}
                    className="flex h-8 w-8 items-center justify-center rounded-xl text-muted-foreground/60 transition-all hover:bg-destructive/15 hover:text-destructive active:scale-90"
                    aria-label="Delete task"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Per-group action bar */}
        <div className="mt-3">
          {allItemsDone ? (
            <div className="flex h-11 items-center justify-center gap-2 rounded-xl border border-success/40 bg-gradient-to-r from-success/15 to-success/25 text-success">
              <Flame className="h-4 w-4" />
              <p className="text-xs font-bold uppercase tracking-wider">
                {t("checklists.dayComplete")}
              </p>
            </div>
          ) : (
            <SwipeCompleteBar onConfirm={() => onCompleteGroup(g.items)} />
          )}
        </div>
      </div>
    );
  };

  if (!multi) {
    return <div className="space-y-3">{groups.map((g, gi) => renderGroup(g, gi))}</div>;
  }

  const safeIndex = Math.min(index, groups.length - 1);

  return (
    <div className="space-y-3">
      {/* Navigation arrows + dots at the top */}
      <div className="flex items-center justify-between px-1">
        <button
          onClick={() => {
            haptic("selection");
            onIndexChange(Math.max(0, safeIndex - 1));
          }}
          disabled={safeIndex === 0}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border/50 bg-card/50 text-foreground/80 transition-all active:scale-95 disabled:opacity-30"
          aria-label="Previous"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-1.5">
          {groups.map((_, i) => (
            <button
              key={i}
              onClick={() => {
                haptic("selection");
                onIndexChange(i);
              }}
              className={`h-1.5 rounded-full transition-all ${
                i === safeIndex ? "w-6 bg-primary" : "w-1.5 bg-muted-foreground/30"
              }`}
              aria-label={`Go to checklist ${i + 1}`}
            />
          ))}
        </div>

        <button
          onClick={() => {
            haptic("selection");
            onIndexChange(Math.min(groups.length - 1, safeIndex + 1));
          }}
          disabled={safeIndex === groups.length - 1}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border/50 bg-card/50 text-foreground/80 transition-all active:scale-95 disabled:opacity-30"
          aria-label="Next"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="relative overflow-hidden" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <div
          className="flex transition-transform duration-300 ease-out"
          style={{ transform: `translateX(-${safeIndex * 100}%)` }}
        >
          {groups.map((g, gi) => (
            <div key={g.listId ?? `slide-${gi}`} className="w-full shrink-0 px-0.5">
              {renderGroup(g, gi)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
