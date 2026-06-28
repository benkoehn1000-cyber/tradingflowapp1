import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import {
  Check, Trash2, ChevronDown, ChevronUp, Target, Sparkles, Flame, Plus, X,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { haptic } from "@/hooks/use-haptics";
import { notifyGoalCompleted } from "@/lib/goal-notify.functions";


export const Route = createFileRoute("/_authenticated/goals")({ component: GoalsPage });

type DailyTask = {
  id: string;
  title: string;
  sort_order: number;
  archived_at: string | null;
  created_at: string;
  list_id: string | null;
  list_title: string | null;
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
};



function GoalsPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();

  const { data: userGoals = [] } = useQuery({
    queryKey: ["user_goals"],
    queryFn: async (): Promise<UserGoal[]> => {
      const { data } = await supabase.from("user_goals").select("*").order("created_at", { ascending: false });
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
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    haptic("success");
    await supabase
      .from("goals")
      .update({ custom_goal_text: null, custom_goal_days: null, custom_goal_started_at: null })
      .eq("user_id", user.id);
    qc.invalidateQueries({ queryKey: ["onboarding_goal"] });
  };

  const missionText = mission?.custom_goal_text ?? null;
  const missionDays = mission?.custom_goal_days ?? null;
  const missionStart = mission?.custom_goal_started_at ? new Date(mission.custom_goal_started_at) : null;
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
  const [newType, setNewType] = useState<"goal" | "checklist">("goal");
  const [newItems, setNewItems] = useState<string[]>(["", ""]);
  const [saving, setSaving] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [showAllCompleted, setShowAllCompleted] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  useEffect(() => {
    const openGoal = () => { setTab("goals"); setNewType("goal"); setAddOpen(true); };
    const openChecklist = () => { setTab("daily"); setNewType("checklist"); setAddOpen(true); };
    window.addEventListener("open-new-goal", openGoal);
    window.addEventListener("open-new-checklist", openChecklist);
    return () => {
      window.removeEventListener("open-new-goal", openGoal);
      window.removeEventListener("open-new-checklist", openChecklist);
    };
  }, []);

  const addGoal = async () => {
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaving(false); return; }

    if (newType === "checklist") {
      if (!newTitle.trim()) { setSaving(false); return; }
      const items = newItems.map((i) => i.trim()).filter(Boolean);
      if (items.length === 0) { setSaving(false); return toast.error("Add at least one item"); }
      const { data: existing } = await supabase.from("daily_tasks").select("id").is("archived_at", null).eq("user_id", user.id);
      const baseOrder = existing?.length ?? 0;
      const listId = (typeof crypto !== "undefined" && "randomUUID" in crypto) ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
      const rows = items.map((title, idx) => ({
        user_id: user.id,
        title,
        sort_order: baseOrder + idx,
        list_id: listId,
        list_title: newTitle.trim(),
      }));
      const { error } = await supabase.from("daily_tasks").insert(rows);
      setSaving(false);
      if (error) return toast.error(error.message);
      setNewTitle(""); setNewDays("30"); setNewType("goal"); setNewItems(["", ""]); setAddOpen(false);
      haptic("success");
      qc.invalidateQueries({ queryKey: ["daily_tasks"] });
      return;
    }

    if (!newTitle.trim()) { setSaving(false); return; }
    const days = Math.max(1, Math.min(365, parseInt(newDays) || 30));
    const { error } = await supabase.from("user_goals").insert({ user_id: user.id, title: newTitle.trim(), target_days: days });
    setSaving(false);
    if (error) return toast.error(error.message);
    setNewTitle(""); setNewDays("30"); setNewType("goal"); setAddOpen(false);
    haptic("success");
    qc.invalidateQueries({ queryKey: ["user_goals"] });
  };

  const completeGoal = async (id: string) => {
    haptic("success");
    setCompletingId(id);
    setExpandedId(null);
    const goal = userGoals.find((g) => g.id === id);

    notifyGoalCompleted({ data: { goalId: id } }).catch((e) => {
      console.warn("notifyGoalCompleted failed", e);
    });

    if (typeof window !== "undefined" && "serviceWorker" in navigator && "Notification" in window && Notification.permission === "granted" && goal) {
      try {
        const reg = await navigator.serviceWorker.getRegistration("/");
        await reg?.showNotification("🎉 Goal completed — congrats!", {
          body: `"${goal.title}" — done. Set the next one.`,
          icon: "/icon-192.png",
          badge: "/icon-192.png",
          tag: `goal-completed-${id}`,
          data: { url: "/goals" },
        });
      } catch {}
    }

    setTimeout(async () => {
      await supabase.from("user_goals").update({ completed_at: new Date().toISOString(), archived_at: new Date().toISOString() }).eq("id", id);
      await qc.invalidateQueries({ queryKey: ["user_goals"] });
      setCompletingId(null);
    }, 900);
  };

  const deleteGoal = async (id: string) => {
    await supabase.from("user_goals").update({ archived_at: new Date().toISOString() }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["user_goals"] });
  };

  const addDaysToGoal = async (id: string, currentTarget: number, extra: number) => {
    haptic("selection");
    const newTarget = Math.max(1, Math.min(365, currentTarget + extra));
    await supabase.from("user_goals").update({ target_days: newTarget }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["user_goals"] });
  };

  const activeGoals = userGoals.filter((g) => !g.archived_at);
  const historyGoals = userGoals
    .filter((g) => g.archived_at)
    .sort((a, b) => new Date(b.archived_at!).getTime() - new Date(a.archived_at!).getTime());
  const visibleHistory = showAllCompleted ? historyGoals : historyGoals.slice(0, 3);

  const [tab, setTab] = useState<"goals" | "daily">("daily");

  return (
    <div className="px-5 pt-14 pb-32">
      <div className="mb-5">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Performance</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">{t("goals.title")}</h1>
      </div>

      <div className="mb-5 glass flex rounded-full p-1">
        <button
          onClick={() => { haptic("selection"); setTab("daily"); }}
          className={`flex-1 rounded-full px-4 py-2 text-xs font-semibold transition-all ${
            tab === "daily" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
          }`}
        >
          Checklist
        </button>
        <button
          onClick={() => { haptic("selection"); setTab("goals"); }}
          className={`flex-1 rounded-full px-4 py-2 text-xs font-semibold transition-all ${
            tab === "goals" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
          }`}
        >
          Goals
        </button>
      </div>


      {tab === "daily" ? (
        <DailyTab />
      ) : (
      <>
      {missionText && (
        <div className="mb-3">
          <MissionCard
            title={missionText}
            daysLeft={missionDaysLeft ?? missionDays ?? 0}
            targetDays={missionDays ?? 0}
            pct={missionPct}
            expanded={expandedId === "__mission__"}
            onToggle={() => { haptic("selection"); setExpandedId(expandedId === "__mission__" ? null : "__mission__"); }}
            onComplete={completeMission}
          />
        </div>
      )}



      {activeGoals.length === 0 && !missionText ? (
        <div className="glass mt-4 rounded-3xl border border-dashed border-border/50 bg-card/30 p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted/40 text-muted-foreground">
            <Target className="h-7 w-7" />
          </div>
          <p className="text-base font-semibold text-foreground/90">{t("goals.empty", { defaultValue: "No active goals" })}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("goals.emptyHint", { defaultValue: "Tap + to create your first goal." })}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {activeGoals.map((g) => (
            <GoalCard
              key={g.id}
              goal={g}
              expanded={expandedId === g.id}
              completing={completingId === g.id}
              onToggle={() => { haptic("selection"); setExpandedId(expandedId === g.id ? null : g.id); }}
              onComplete={() => completeGoal(g.id)}
              onDelete={() => deleteGoal(g.id)}
              onAddDays={(extra) => addDaysToGoal(g.id, g.target_days, extra)}
            />
          ))}
        </div>
      )}

      {historyGoals.length > 0 && (
        <div className="mt-8">
          <button
            onClick={() => { haptic("selection"); setHistoryOpen((v) => !v); }}
            className="mb-3 flex w-full items-end justify-between"
          >
            <div className="text-left">
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground/80">History</p>
              <h2 className="mt-0.5 text-lg font-semibold tracking-tight">Verlauf</h2>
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
                  onClick={() => { haptic("selection"); setShowAllCompleted((v) => !v); }}
                  className="mt-3 w-full rounded-2xl border border-border/40 bg-card/40 py-2.5 text-xs font-semibold text-muted-foreground transition-all hover:bg-card/70 active:scale-[0.98]"
                >
                  {showAllCompleted ? "Show less" : `Show more (${historyGoals.length - 3})`}
                </button>
              )}
            </>
          )}
        </div>
      )}
      </>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="rounded-3xl">
          <DialogHeader>
            <DialogTitle>{newType === "checklist" ? "New Checklist" : t("goals.newGoal")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="glass flex rounded-full p-1">
              <button
                type="button"
                onClick={() => { haptic("selection"); setNewType("goal"); }}
                className={`flex-1 rounded-full px-4 py-2 text-xs font-semibold transition-all ${
                  newType === "goal" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                }`}
              >
                Goal
              </button>
              <button
                type="button"
                onClick={() => { haptic("selection"); setNewType("checklist"); }}
                className={`flex-1 rounded-full px-4 py-2 text-xs font-semibold transition-all ${
                  newType === "checklist" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                }`}
              >
                Checklist
              </button>
            </div>
            <div>
              <Label htmlFor="title">{newType === "checklist" ? "Title" : t("goals.whatsYourGoal")}</Label>
              <Input
                id="title"
                autoFocus
                placeholder={newType === "checklist" ? "e.g. Morning routine" : ""}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />
              {newType === "goal" && (
                <p className="mt-1 text-xs text-muted-foreground">{t("goals.enterFreely")}</p>
              )}
            </div>
            {newType === "checklist" && (
              <div>
                <Label>Items</Label>
                <div className="space-y-2">
                  {newItems.map((val, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="w-6 shrink-0 text-center text-xs font-semibold text-muted-foreground">{idx + 1}.</span>
                      <Input
                        placeholder={`Item ${idx + 1}`}
                        value={val}
                        onChange={(e) => setNewItems((arr) => arr.map((v, i) => (i === idx ? e.target.value : v)))}
                      />
                      {newItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => { haptic("selection"); setNewItems((arr) => arr.filter((_, i) => i !== idx)); }}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                          aria-label="Remove item"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => { haptic("selection"); setNewItems((arr) => [...arr, ""]); }}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border/50 bg-card/30 py-2 text-xs font-semibold text-muted-foreground transition-all hover:bg-card/60 hover:text-foreground active:scale-[0.98]"
                >
                  <Plus className="h-4 w-4" /> Add item
                </button>
              </div>
            )}
            {newType === "goal" && (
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
                      onClick={() => { haptic("selection"); setNewDays(d); }}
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
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAddOpen(false)}>{t("common.cancel")}</Button>
            <Button onClick={addGoal} disabled={saving || !newTitle.trim()}>{t("common.add")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function GoalCard({
  goal, expanded, completing, onToggle, onComplete, onDelete, onAddDays,
}: {
  goal: UserGoal;
  expanded: boolean;
  completing: boolean;
  onToggle: () => void;
  onComplete: () => void;
  onDelete: () => void;
  onAddDays: (extra: number) => void;
}) {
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
    <div className={`group relative overflow-hidden rounded-3xl border transition-all duration-700 ${stateBg}`}>
      <div className={`pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full blur-3xl transition-opacity duration-500 ${glow}`} />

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

      <button onClick={onToggle} className="relative w-full p-5 text-left" disabled={completing}>
        <div className="flex items-center gap-3">
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ring-1 ${iconStyle}`}>
            <Target className="h-5 w-5" strokeWidth={2.5} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-semibold tracking-tight">{goal.title}</p>
            <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
              {expired ? (
                <span className="font-semibold text-destructive">Time's up</span>
              ) : (
                <>
                  <span className="font-medium tabular-nums text-foreground/80">{daysLeft}</span>
                  <span>of {goal.target_days} days left</span>
                </>
              )}
              <span className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                expired ? "bg-destructive/20 text-destructive" : warning ? "bg-warning/20 text-warning" : "bg-secondary"
              }`}>{Math.round(pct)}%</span>
            </div>
          </div>
          {expanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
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
          <div className="mb-3">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              {expired ? "Extend deadline" : "Add more days"}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {[7, 14, 30, 60].map((d) => (
                <button
                  key={d}
                  onClick={() => onAddDays(d)}
                  className="flex-1 min-w-[60px] rounded-2xl border border-border/50 bg-secondary/50 px-3 py-2 text-xs font-semibold text-foreground transition-all hover:bg-secondary hover:border-primary/40 active:scale-95"
                >
                  +{d}
                </button>
              ))}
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
            <AlertDialogAction onClick={onDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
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
    <div className={`animate-fade-in group flex items-center gap-3 rounded-2xl border px-4 py-3 ${
      isSuccess
        ? "border-success/20 bg-gradient-to-r from-success/10 to-transparent"
        : "border-destructive/20 bg-gradient-to-r from-destructive/10 to-transparent"
    }`}>
      <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ring-1 ${
        isSuccess
          ? "bg-success/20 text-success ring-success/30"
          : "bg-destructive/20 text-destructive ring-destructive/30"
      }`}>
        {isSuccess ? (
          <Check className="h-4 w-4" strokeWidth={3} />
        ) : (
          <Trash2 className="h-4 w-4" strokeWidth={2.5} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className={`truncate text-sm font-semibold ${isSuccess ? "line-through decoration-success/40" : ""}`}>{goal.title}</p>
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
          {isSuccess ? `Completed in ${elapsedDays}/${goal.target_days} days` : `Expired — ${elapsedDays}/${goal.target_days} days`}
        </p>
      </div>
    </div>
  );
}

function MissionCard({
  title, daysLeft, targetDays, pct, expanded, onToggle, onComplete,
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
                {daysLeft} of {targetDays} days left
              </p>
            )}
          </div>
          {expanded ? <ChevronUp className="ml-3 h-4 w-4 text-muted-foreground" /> : <ChevronDown className="ml-3 h-4 w-4 text-muted-foreground" />}
        </div>
        {targetDays > 0 && (
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                urgent ? "bg-gradient-to-r from-primary to-destructive" : "bg-gradient-to-r from-primary to-success"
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
  const [dx, setDx] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const startX = useRef<number | null>(null);
  const ref = useRef<HTMLDivElement | null>(null);
  const widthRef = useRef(0);
  const THRESHOLD = 0.7;

  useEffect(() => { if (ref.current) widthRef.current = ref.current.offsetWidth; }, []);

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
      onMouseMove={(e) => { if (startX.current !== null) onMove(e.clientX); }}
      onMouseUp={onUp}
      onMouseLeave={() => { if (startX.current !== null) onUp(); }}
    >
      <div
        className="pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r from-success/50 to-success/80"
        style={{ width: `${pct * 100}%`, transition: startX.current === null ? "width 350ms ease-out" : "none" }}
      />
      <div className="relative flex h-full items-center justify-center select-none text-success">
        {reached ? (
          <div className="flex items-center gap-2">
            <Check className="h-5 w-5 animate-scale-in" strokeWidth={3} />
            <p className="text-sm font-bold uppercase tracking-wider">Geschafft!</p>
          </div>
        ) : (
          <p className="text-sm font-bold uppercase tracking-wider">Swipe to complete →</p>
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
  const [dx, setDx] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const startX = useRef<number | null>(null);
  const ref = useRef<HTMLDivElement | null>(null);
  const widthRef = useRef(0);
  const THRESHOLD = 0.7;

  useEffect(() => { if (ref.current) widthRef.current = ref.current.offsetWidth; }, []);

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
      onMouseMove={(e) => { if (startX.current !== null) onMove(e.clientX); }}
      onMouseUp={onUp}
      onMouseLeave={() => { if (startX.current !== null) onUp(); }}
    >
      <div
        className="pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r from-destructive/50 to-destructive/80"
        style={{ width: `${pct * 100}%`, transition: startX.current === null ? "width 350ms ease-out" : "none" }}
      />
      <div className="relative flex h-full items-center justify-center select-none text-destructive">
        {reached ? (
          <div className="flex items-center gap-2">
            <Trash2 className="h-5 w-5 animate-scale-in" strokeWidth={2.5} />
            <p className="text-sm font-bold uppercase tracking-wider">Gelöscht!</p>
          </div>
        ) : (
          <p className="text-sm font-bold uppercase tracking-wider">Swipe to delete →</p>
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

/**
 * Streak: counts consecutive weekdays (Mon-Fri) where the user has completed
 * every active daily task. Weekends are skipped (don't break, don't add).
 */
function computeDailyStreak(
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
    if (allDone) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      // today not yet complete: don't break, just stop counting from today
      if (i === 0) {
        cursor.setDate(cursor.getDate() - 1);
        continue;
      }
      break;
    }
  }
  return streak;
}

function DailyTab() {
  const qc = useQueryClient();
  const today = todayKey();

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

  const todayDone = new Set(
    completions.filter((c) => c.completed_date === today).map((c) => c.task_id),
  );
  const byDate = new Map<string, Set<string>>();
  for (const c of completions) {
    if (!byDate.has(c.completed_date)) byDate.set(c.completed_date, new Set());
    byDate.get(c.completed_date)!.add(c.task_id);
  }
  const streak = computeDailyStreak(
    byDate,
    tasks.map((t) => t.id),
  );
  const allDoneToday =
    tasks.length > 0 && tasks.every((t) => todayDone.has(t.id));

  const toggleTask = async (taskId: string, done: boolean) => {
    haptic("selection");
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    if (done) {
      const row = completions.find(
        (c) => c.task_id === taskId && c.completed_date === today,
      );
      if (row) await supabase.from("daily_completions").delete().eq("id", row.id);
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
  };

  const deleteList = async (listId: string) => {
    haptic("selection");
    await supabase
      .from("daily_tasks")
      .update({ archived_at: new Date().toISOString() })
      .eq("list_id", listId);
    qc.invalidateQueries({ queryKey: ["daily_tasks"] });
  };

  const completeDay = async () => {
    if (tasks.length === 0 || allDoneToday) return;
    haptic("success");
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const missing = tasks.filter((t) => !todayDone.has(t.id));
    const rows = missing.map((t) => ({
      user_id: user.id,
      task_id: t.id,
      completed_date: today,
    }));
    if (rows.length) await supabase.from("daily_completions").insert(rows);
    qc.invalidateQueries({ queryKey: ["daily_completions"] });
  };

  // Group tasks by list_id (null = legacy standalone items)
  const groups: { listId: string | null; title: string | null; items: DailyTask[] }[] = [];
  const groupMap = new Map<string, number>();
  for (const t of tasks) {
    const key = t.list_id ?? `__solo_${t.id}`;
    if (groupMap.has(key)) {
      groups[groupMap.get(key)!].items.push(t);
    } else {
      groupMap.set(key, groups.length);
      groups.push({ listId: t.list_id, title: t.list_title, items: [t] });
    }
  }

  return (
    <div className="space-y-4">
      {/* Streak header */}
      <div className="flex items-center justify-between rounded-3xl border border-border/40 bg-gradient-to-br from-orange-500/15 via-orange-500/5 to-transparent p-5">
        <div>
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground">
            Daily Streak
          </p>
          <p className="mt-1 text-3xl font-bold tabular-nums">{streak}</p>
          <p className="text-xs text-muted-foreground">
            {streak === 1 ? "day" : "days"} · weekdays only
          </p>
        </div>
        <div
          className={`flex h-16 w-16 items-center justify-center rounded-full ring-2 ${
            streak > 0
              ? "bg-orange-500/20 text-orange-400 ring-orange-500/40"
              : "bg-muted/30 text-muted-foreground ring-border/40"
          }`}
        >
          <Flame
            className={`h-8 w-8 ${streak > 0 ? "animate-pulse" : ""}`}
            strokeWidth={2.5}
          />
        </div>
      </div>

      {/* Task list */}
      {tasks.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border/50 bg-card/30 p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted/40 text-muted-foreground">
            <Check className="h-7 w-7" />
          </div>
          <p className="text-base font-semibold text-foreground/90">
            No checklists yet
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Tap + to create a daily checklist.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {groups.map((g, gi) => {
            const allItemsDone = g.items.every((it) => todayDone.has(it.id));
            return (
              <div
                key={g.listId ?? `solo-${gi}`}
                className={`rounded-3xl border p-4 transition-all ${
                  allItemsDone
                    ? "border-success/40 bg-success/10"
                    : "border-border/40 bg-card/60"
                }`}
              >
                {g.title && (
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-sm font-bold tracking-tight">{g.title}</p>
                    {g.listId && (
                      <button
                        onClick={() => deleteList(g.listId!)}
                        className="flex h-7 w-7 items-center justify-center rounded-xl text-muted-foreground/60 transition-all hover:bg-destructive/15 hover:text-destructive active:scale-90"
                        aria-label="Delete list"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                )}
                <div className="space-y-2">
                  {g.items.map((t) => {
                    const done = todayDone.has(t.id);
                    return (
                      <div
                        key={t.id}
                        className={`group flex items-center gap-3 rounded-2xl border p-3 transition-all ${
                          done
                            ? "border-success/40 bg-success/10"
                            : "border-border/30 bg-card/40"
                        }`}
                      >
                        <button
                          onClick={() => toggleTask(t.id, done)}
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-all active:scale-90 ${
                            done
                              ? "border-success bg-success text-success-foreground"
                              : "border-border/60 bg-transparent hover:border-primary/60"
                          }`}
                          aria-label={done ? "Mark undone" : "Mark done"}
                        >
                          {done && <Check className="h-4 w-4" strokeWidth={3} />}
                        </button>
                        <p
                          className={`min-w-0 flex-1 truncate text-sm font-medium ${
                            done ? "text-muted-foreground line-through" : ""
                          }`}
                        >
                          {t.title}
                        </p>
                        {!g.listId && (
                          <button
                            onClick={() => deleteTask(t.id)}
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
              </div>
            );
          })}
        </div>
      )}


      {/* Swipe "Geschafft" */}
      {tasks.length > 0 && (
        <div className="pt-2">
          {allDoneToday ? (
            <div className="flex h-14 items-center justify-center gap-2 rounded-2xl border border-success/40 bg-gradient-to-r from-success/15 to-success/25 text-success">
              <Flame className="h-5 w-5" />
              <p className="text-sm font-bold uppercase tracking-wider">
                Day complete!
              </p>
            </div>
          ) : (
            <SwipeCompleteBar onConfirm={completeDay} />
          )}
        </div>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="rounded-3xl">
          <DialogHeader>
            <DialogTitle>New daily task</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Label htmlFor="daily-title">Task</Label>
            <Input
              id="daily-title"
              autoFocus
              placeholder="e.g. Review trades"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") addTask(); }}
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button onClick={addTask} disabled={!newTitle.trim()}>
              Add
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

