import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Plus, Check, Trash2, ChevronDown, ChevronUp, Target, Sparkles,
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

export const Route = createFileRoute("/_authenticated/goals")({ component: GoalsPage });

type UserGoal = {
  id: string;
  title: string;
  target_days: number;
  completed_at: string | null;
  created_at: string;
};

type Checkin = { goal_id: string; day: string; passed: boolean };

function GoalsPage() {
  const qc = useQueryClient();

  const { data: userGoals = [] } = useQuery({
    queryKey: ["user_goals"],
    queryFn: async (): Promise<UserGoal[]> => {
      const { data } = await supabase.from("user_goals").select("*").order("created_at", { ascending: false });
      return (data ?? []) as UserGoal[];
    },
  });

  const { data: checkins = [] } = useQuery({
    queryKey: ["goal_checkins"],
    queryFn: async (): Promise<Checkin[]> => {
      const { data } = await supabase.from("user_goal_checkins").select("goal_id, day, passed");
      return (data ?? []) as Checkin[];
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
  const [saving, setSaving] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const addGoal = async () => {
    if (!newTitle.trim()) return;
    const days = Math.max(1, Math.min(365, parseInt(newDays) || 30));
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaving(false); return; }
    const { error } = await supabase.from("user_goals").insert({ user_id: user.id, title: newTitle.trim(), target_days: days });
    setSaving(false);
    if (error) return toast.error(error.message);
    setNewTitle(""); setNewDays("30"); setAddOpen(false);
    haptic("success");
    qc.invalidateQueries({ queryKey: ["user_goals"] });
  };

  const checkIn = async (goalId: string, passed: boolean) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const today = new Date().toISOString().slice(0, 10);
    haptic(passed ? "success" : "warning");
    const { error } = await supabase
      .from("user_goal_checkins")
      .upsert({ goal_id: goalId, user_id: user.id, day: today, passed }, { onConflict: "goal_id,day" });
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["goal_checkins"] });
  };

  const deleteGoal = async (id: string) => {
    await supabase.from("user_goals").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["user_goals"] });
    qc.invalidateQueries({ queryKey: ["goal_checkins"] });
  };

  const statsFor = (goalId: string) => {
    const list = checkins.filter((c) => c.goal_id === goalId);
    const passed = list.filter((c) => c.passed).length;
    const failed = list.filter((c) => !c.passed).length;
    const today = new Date().toISOString().slice(0, 10);
    const todayEntry = list.find((c) => c.day === today);
    return { passed, failed, today: todayEntry?.passed ?? null };
  };

  return (
    <div className="px-5 pt-14 pb-32">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Performance</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Goals</h1>
        </div>
        <button
          onClick={() => { haptic("selection"); setAddOpen(true); }}
          className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/30 transition-transform active:scale-90"
          aria-label="Add goal"
        >
          <Plus className="h-5 w-5" strokeWidth={2.5} />
        </button>
      </div>

      {missionText && (
        <div className="mb-4 overflow-hidden rounded-3xl border border-primary/40 bg-gradient-to-br from-primary/20 via-primary/5 to-transparent p-5 shadow-lg shadow-primary/20">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/25">
              <Sparkles className="h-5 w-5 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] uppercase tracking-widest text-primary/80">Your Mission</p>
              <p className="mt-1 text-base font-semibold leading-snug">{missionText}</p>
              {missionDays && (
                <>
                  <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                    <span>{missionDaysLeft} of {missionDays} days left</span>
                    <span>{Math.round(missionPct)}%</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
                    <div className="h-full rounded-full bg-gradient-to-r from-primary to-success transition-all" style={{ width: `${missionPct}%` }} />
                  </div>
                </>
              )}
              <button
                onClick={completeMission}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-success/20 px-4 py-2.5 text-sm font-semibold text-success transition-all hover:bg-success/30 active:scale-95"
              >
                <Check className="h-4 w-4" strokeWidth={3} /> Mark as completed
              </button>
            </div>
          </div>
        </div>
      )}

      {userGoals.length === 0 && !missionText ? (
        <div className="glass mt-10 rounded-3xl p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15">
            <Target className="h-7 w-7 text-primary" />
          </div>
          <p className="text-base font-semibold">No goals yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Tap the + button to add your first goal.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {userGoals.map((g) => {
            const s = statsFor(g.id);
            return (
              <GoalCard
                key={g.id}
                goal={g}
                stats={s}
                expanded={expandedId === g.id}
                onToggle={() => { haptic("selection"); setExpandedId(expandedId === g.id ? null : g.id); }}
                onPass={() => checkIn(g.id, true)}
                onFail={() => checkIn(g.id, false)}
                onDelete={() => deleteGoal(g.id)}
              />
            );
          })}
        </div>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="rounded-3xl">
          <DialogHeader>
            <DialogTitle>New Goal</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="title">Goal</Label>
              <Input id="title" autoFocus placeholder="z.B. Disziplin halten" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="days">Target days</Label>
              <Input id="days" type="number" min={1} max={365} value={newDays} onChange={(e) => setNewDays(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={addGoal} disabled={saving || !newTitle.trim()}>Add</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function GoalCard({
  goal, stats, expanded, onToggle, onPass, onFail, onDelete,
}: {
  goal: UserGoal;
  stats: { passed: number; failed: number; today: boolean | null };
  expanded: boolean;
  onToggle: () => void;
  onPass: () => void;
  onFail: () => void;
  onDelete: () => void;
}) {
  const todayState = stats.today; // null | true | false
  const glow =
    todayState === true ? "shadow-[0_0_40px_-8px_rgb(34_197_94/0.5)] border-success/40"
    : todayState === false ? "shadow-[0_0_40px_-8px_rgb(239_68_68/0.5)] border-destructive/40"
    : "border-border/40";

  return (
    <div className={`glass overflow-hidden rounded-3xl border transition-all duration-300 ${glow}`}>
      <button onClick={onToggle} className="flex w-full items-center gap-3 p-4 text-left">
        <div className={`flex h-10 w-10 items-center justify-center rounded-2xl ${
          todayState === true ? "bg-success/20 text-success"
          : todayState === false ? "bg-destructive/20 text-destructive"
          : "bg-secondary text-primary"
        }`}>
          {todayState === true ? <Check className="h-5 w-5" strokeWidth={3} />
          : todayState === false ? <X className="h-5 w-5" strokeWidth={3} />
          : <Target className="h-5 w-5" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{goal.title}</p>
          <div className="mt-0.5 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="text-success">Passed {stats.passed}/{goal.target_days}</span>
            <span className="text-destructive">Failed {stats.failed}/{goal.target_days}</span>
          </div>
        </div>
        {expanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
      </button>

      {expanded && (
        <div className="animate-fade-in border-t border-border/40 p-3">
          <p className="mb-3 text-center text-[11px] uppercase tracking-widest text-muted-foreground">
            Swipe down to log today
          </p>
          <div className="grid grid-cols-2 gap-2">
            <SwipeButton variant="success" onConfirm={onPass} active={todayState === true} label="Passed" />
            <SwipeButton variant="destructive" onConfirm={onFail} active={todayState === false} label="Failed" />
          </div>
          <button
            onClick={onDelete}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl p-2 text-xs text-muted-foreground/70 hover:text-destructive"
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete goal
          </button>
        </div>
      )}
    </div>
  );
}

function SwipeButton({
  variant, onConfirm, active, label,
}: { variant: "success" | "destructive"; onConfirm: () => void; active: boolean; label: string }) {
  const [dy, setDy] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const startY = useRef<number | null>(null);
  const ref = useRef<HTMLDivElement | null>(null);
  const heightRef = useRef(0);
  const THRESHOLD = 0.6;

  useEffect(() => { if (ref.current) heightRef.current = ref.current.offsetHeight; }, []);

  const onDown = (y: number) => {
    startY.current = y;
    if (ref.current) heightRef.current = ref.current.offsetHeight;
  };
  const onMove = (y: number) => {
    if (startY.current === null) return;
    setDy(Math.max(0, Math.min(heightRef.current, y - startY.current)));
  };
  const onUp = () => {
    if (startY.current === null) return;
    const pct = dy / Math.max(1, heightRef.current);
    if (pct >= THRESHOLD) {
      setConfirmed(true);
      setDy(heightRef.current);
      setTimeout(() => { onConfirm(); setDy(0); setConfirmed(false); }, 300);
    } else {
      setDy(0);
    }
    startY.current = null;
  };

  const pct = heightRef.current ? dy / heightRef.current : 0;
  const colorClasses = variant === "success"
    ? "from-success/30 to-success/60 text-success border-success/30"
    : "from-destructive/30 to-destructive/60 text-destructive border-destructive/30";
  const fillClasses = variant === "success" ? "bg-success/70" : "bg-destructive/70";
  const activeRing = active
    ? variant === "success" ? "ring-2 ring-success/50" : "ring-2 ring-destructive/50"
    : "";

  return (
    <div
      ref={ref}
      className={`relative h-28 overflow-hidden rounded-2xl border bg-gradient-to-b ${colorClasses} ${activeRing} ${confirmed ? "scale-105" : ""} transition-transform`}
      style={{ touchAction: "none" }}
      onTouchStart={(e) => onDown(e.touches[0].clientY)}
      onTouchMove={(e) => onMove(e.touches[0].clientY)}
      onTouchEnd={onUp}
      onMouseDown={(e) => onDown(e.clientY)}
      onMouseMove={(e) => { if (startY.current !== null) onMove(e.clientY); }}
      onMouseUp={onUp}
      onMouseLeave={() => { if (startY.current !== null) onUp(); }}
    >
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 ${fillClasses}`}
        style={{ height: `${pct * 100}%`, transition: startY.current === null ? "height 300ms ease-out" : "none" }}
      />
      <div className="relative flex h-full flex-col items-center justify-center gap-1 select-none">
        <ChevronDown className={`h-6 w-6 ${pct > 0.1 ? "animate-bounce" : "animate-pulse"}`} />
        <p className="text-sm font-bold uppercase tracking-wider">{label}</p>
        <p className="text-[10px] opacity-70">swipe down</p>
      </div>
    </div>
  );
}
