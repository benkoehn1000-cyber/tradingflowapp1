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

  const completeGoal = async (id: string) => {
    haptic("success");
    await supabase.from("user_goals").update({ completed_at: new Date().toISOString() }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["user_goals"] });
  };

  const deleteGoal = async (id: string) => {
    await supabase.from("user_goals").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["user_goals"] });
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
          {userGoals.filter((g) => !g.completed_at).map((g) => (
            <GoalCard
              key={g.id}
              goal={g}
              expanded={expandedId === g.id}
              onToggle={() => { haptic("selection"); setExpandedId(expandedId === g.id ? null : g.id); }}
              onComplete={() => completeGoal(g.id)}
              onDelete={() => deleteGoal(g.id)}
            />
          ))}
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
  goal, expanded, onToggle, onComplete, onDelete,
}: {
  goal: UserGoal;
  expanded: boolean;
  onToggle: () => void;
  onComplete: () => void;
  onDelete: () => void;
}) {
  const created = new Date(goal.created_at).getTime();
  const elapsedDays = (Date.now() - created) / 86400000;
  const pct = Math.max(0, Math.min(100, (elapsedDays / goal.target_days) * 100));
  const daysLeft = Math.max(0, Math.ceil(goal.target_days - elapsedDays));
  const urgent = pct >= 80;
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <div className="overflow-hidden rounded-3xl border border-border/40 bg-card/60 backdrop-blur-xl transition-all duration-300">
      <button onClick={onToggle} className="w-full p-5 text-left">
        <div className="flex items-center justify-between">
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-semibold">{goal.title}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {daysLeft} of {goal.target_days} days left
            </p>
          </div>
          {expanded ? <ChevronUp className="ml-3 h-4 w-4 text-muted-foreground" /> : <ChevronDown className="ml-3 h-4 w-4 text-muted-foreground" />}
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              urgent ? "bg-gradient-to-r from-warning to-destructive" : "bg-gradient-to-r from-primary to-success"
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </button>

      {expanded && (
        <div className="animate-fade-in border-t border-border/40 p-4">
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

function SwipeCompleteBar({ onConfirm }: { onConfirm: () => void }) {
  const [dy, setDy] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const startY = useRef<number | null>(null);
  const ref = useRef<HTMLDivElement | null>(null);
  const heightRef = useRef(0);
  const THRESHOLD = 0.55;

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
    const p = dy / Math.max(1, heightRef.current);
    if (p >= THRESHOLD) {
      setConfirmed(true);
      setDy(heightRef.current);
      setTimeout(() => onConfirm(), 350);
    } else {
      setDy(0);
    }
    startY.current = null;
  };

  const pct = heightRef.current ? dy / heightRef.current : 0;
  const reached = pct >= THRESHOLD;

  return (
    <div
      ref={ref}
      className={`relative h-24 overflow-hidden rounded-2xl border border-success/30 bg-gradient-to-b from-success/15 to-success/30 transition-transform ${confirmed ? "scale-105 shadow-[0_0_60px_-5px_rgb(34_197_94/0.6)]" : ""}`}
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
        className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-success/60 to-success/80"
        style={{ height: `${pct * 100}%`, transition: startY.current === null ? "height 350ms ease-out" : "none" }}
      />
      <div className="relative flex h-full flex-col items-center justify-center gap-1 select-none text-success">
        {reached ? (
          <>
            <Check className="h-7 w-7 animate-scale-in" strokeWidth={3} />
            <p className="text-sm font-bold uppercase tracking-wider">Geschafft!</p>
          </>
        ) : (
          <>
            <ChevronDown className={`h-6 w-6 ${pct > 0.1 ? "animate-bounce" : "animate-pulse"}`} />
            <p className="text-sm font-bold uppercase tracking-wider">Swipe to complete</p>
          </>
        )}
      </div>
    </div>
  );
}
