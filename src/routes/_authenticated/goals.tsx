import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Flame, Trophy, Target as TargetIcon, Calendar, Sparkles,
  Plus, Check, ChevronsRight, Trash2,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { haptic } from "@/hooks/use-haptics";

export const Route = createFileRoute("/_authenticated/goals")({ component: GoalsPage });

type Goal = {
  daily_target: number;
  weekly_target: number;
  monthly_target: number;
  consistency_streak: number;
  custom_goal_text: string | null;
  custom_goal_days: number | null;
  custom_goal_started_at: string | null;
};

type UserGoal = {
  id: string;
  title: string;
  completed_at: string | null;
  created_at: string;
};

function GoalsPage() {
  const qc = useQueryClient();

  const { data: goal } = useQuery({
    queryKey: ["goals"],
    queryFn: async (): Promise<Goal | null> => {
      const { data } = await supabase.from("goals").select("*").maybeSingle();
      return data as Goal | null;
    },
  });

  const { data: trades = [] } = useQuery({
    queryKey: ["trades", "for-goals"],
    queryFn: async () => {
      const { data } = await supabase.from("trades").select("pnl, traded_at, outcome");
      return data ?? [];
    },
  });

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

  const [addOpen, setAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [saving, setSaving] = useState(false);

  const addGoal = async () => {
    if (!newTitle.trim()) return;
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaving(false); return; }
    const { error } = await supabase.from("user_goals").insert({ user_id: user.id, title: newTitle.trim() });
    setSaving(false);
    if (error) return toast.error(error.message);
    setNewTitle("");
    setAddOpen(false);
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

  const now = new Date();
  const startDay = new Date(now); startDay.setHours(0, 0, 0, 0);
  const startWeek = new Date(now); startWeek.setDate(now.getDate() - now.getDay());
  const startMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const sum = (since: Date) =>
    trades
      .filter((t) => new Date(t.traded_at) >= since)
      .reduce((a, t) => a + (Number(t.pnl) || 0), 0);

  const daily = sum(startDay);
  const weekly = sum(startWeek);
  const monthly = sum(startMonth);

  const dT = goal?.daily_target ?? 100;
  const wT = goal?.weekly_target ?? 500;
  const mT = goal?.monthly_target ?? 2000;
  const streak = goal?.consistency_streak ?? 0;

  const customText = goal?.custom_goal_text ?? null;
  const customDays = goal?.custom_goal_days ?? null;
  const customStart = goal?.custom_goal_started_at ? new Date(goal.custom_goal_started_at) : null;
  let daysLeft: number | null = null;
  let progressPct = 0;
  if (customStart && customDays) {
    const elapsedDays = (Date.now() - customStart.getTime()) / 86400000;
    daysLeft = Math.max(0, Math.ceil(customDays - elapsedDays));
    progressPct = Math.max(0, Math.min(100, (elapsedDays / customDays) * 100));
  }

  const openGoals = userGoals.filter((g) => !g.completed_at);
  const doneGoals = userGoals.filter((g) => !!g.completed_at);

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

      {customText && (
        <div className="glass mb-5 overflow-hidden rounded-3xl p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/15">
              <Sparkles className="h-5 w-5 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Your Mission</p>
              <p className="mt-1 text-base font-semibold leading-snug">{customText}</p>
              <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                <span>{daysLeft} of {customDays} days left</span>
                <span>{Math.round(progressPct)}%</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
                <div className="h-full rounded-full bg-gradient-to-r from-primary to-success transition-all" style={{ width: `${progressPct}%` }} />
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="glass mb-5 flex items-center gap-4 rounded-3xl p-5">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15">
          <Flame className="h-7 w-7 text-primary" />
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Streak</p>
          <p className="text-2xl font-bold">{streak} <span className="text-sm font-medium text-muted-foreground">days</span></p>
        </div>
        <Trophy className="ml-auto h-6 w-6 text-primary/60" />
      </div>

      {userGoals.length > 0 && (
        <div className="mb-6">
          <div className="mb-2 flex items-center justify-between px-1">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">My Goals</p>
            <p className="text-xs text-muted-foreground">{doneGoals.length}/{userGoals.length} done</p>
          </div>
          <div className="space-y-2">
            {openGoals.map((g) => (
              <SwipeGoal key={g.id} goal={g} onComplete={() => completeGoal(g.id)} onDelete={() => deleteGoal(g.id)} />
            ))}
            {doneGoals.map((g) => (
              <div key={g.id} className="glass flex items-center gap-3 rounded-2xl p-4 opacity-70 animate-fade-in">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-success/20 text-success">
                  <Check className="h-4 w-4" strokeWidth={3} />
                </div>
                <p className="flex-1 text-sm font-medium line-through">{g.title}</p>
                <button onClick={() => deleteGoal(g.id)} className="text-muted-foreground hover:text-destructive">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-3">
        <GoalRow label="Daily Goal" icon={<Calendar className="h-5 w-5" />} value={daily} target={dT} />
        <GoalRow label="Weekly Goal" icon={<TargetIcon className="h-5 w-5" />} value={weekly} target={wT} />
        <GoalRow label="Monthly Goal" icon={<Trophy className="h-5 w-5" />} value={monthly} target={mT} />
      </div>

      <div className="glass mt-5 rounded-3xl p-5">
        <p className="text-xs uppercase tracking-wider text-muted-foreground">Motivation</p>
        <p className="mt-2 text-sm leading-relaxed">
          "Consistency beats intensity. Every documented trade makes you better."
        </p>
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="rounded-3xl">
          <DialogHeader>
            <DialogTitle>New Goal</DialogTitle>
          </DialogHeader>
          <Input
            autoFocus
            placeholder="z.B. 5 Trades dokumentieren"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") addGoal(); }}
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={addGoal} disabled={saving || !newTitle.trim()}>Add</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SwipeGoal({ goal, onComplete, onDelete }: { goal: UserGoal; onComplete: () => void; onDelete: () => void }) {
  const [dx, setDx] = useState(0);
  const [completing, setCompleting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const startX = useRef<number | null>(null);
  const widthRef = useRef<number>(0);
  const rowRef = useRef<HTMLDivElement | null>(null);
  const THRESHOLD = 0.55;

  useEffect(() => {
    if (rowRef.current) widthRef.current = rowRef.current.offsetWidth;
  }, []);

  const onDown = (clientX: number) => {
    startX.current = clientX;
    setDragging(true);
    if (rowRef.current) widthRef.current = rowRef.current.offsetWidth;
  };
  const onMove = (clientX: number) => {
    if (startX.current === null) return;
    const d = Math.max(0, Math.min(widthRef.current, clientX - startX.current));
    setDx(d);
  };
  const onUp = () => {
    if (startX.current === null) return;
    const pct = dx / Math.max(1, widthRef.current);
    if (pct >= THRESHOLD) {
      setCompleting(true);
      setDx(widthRef.current);
      setTimeout(() => onComplete(), 320);
    } else {
      setDx(0);
    }
    startX.current = null;
    setDragging(false);
  };

  const pct = widthRef.current ? dx / widthRef.current : 0;
  const reached = pct >= THRESHOLD;

  return (
    <div
      ref={rowRef}
      className={`relative overflow-hidden rounded-2xl border border-border/40 bg-card/60 backdrop-blur-xl transition-all duration-300 ${completing ? "scale-95 opacity-0" : ""}`}
      style={{ touchAction: "pan-y" }}
    >
      <div
        className="pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r from-success/40 to-success/70"
        style={{ width: `${pct * 100}%`, transition: dragging ? "none" : "width 300ms ease-out" }}
      />
      {reached && (
        <div className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 animate-scale-in">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-success text-success-foreground shadow-lg">
            <Check className="h-5 w-5" strokeWidth={3} />
          </div>
        </div>
      )}
      <div
        className="relative flex items-center gap-3 p-4"
        style={{ transform: `translateX(${dx * 0.15}px)`, transition: dragging ? "none" : "transform 300ms ease-out" }}
        onTouchStart={(e) => onDown(e.touches[0].clientX)}
        onTouchMove={(e) => onMove(e.touches[0].clientX)}
        onTouchEnd={onUp}
        onMouseDown={(e) => onDown(e.clientX)}
        onMouseMove={(e) => { if (startX.current !== null) onMove(e.clientX); }}
        onMouseUp={onUp}
        onMouseLeave={() => { if (startX.current !== null) onUp(); }}
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-muted-foreground">
          <ChevronsRight className="h-4 w-4 animate-pulse" />
        </div>
        <p className="flex-1 select-none text-sm font-medium">{goal.title}</p>
        <button
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className="text-muted-foreground/60 hover:text-destructive"
          aria-label="Delete"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
      <p className="pointer-events-none absolute bottom-1 left-0 right-0 text-center text-[10px] uppercase tracking-widest text-muted-foreground/60">
        swipe to complete →
      </p>
    </div>
  );
}

function GoalRow({ label, icon, value, target }: { label: string; icon: React.ReactNode; value: number; target: number }) {
  const pct = Math.max(0, Math.min(100, (value / target) * 100));
  const reached = value >= target;
  return (
    <div className="glass rounded-3xl p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`flex h-10 w-10 items-center justify-center rounded-2xl ${reached ? "bg-success/15 text-success" : "bg-secondary text-primary"}`}>
            {icon}
          </div>
          <div>
            <p className="text-sm font-semibold">{label}</p>
            <p className="text-xs text-muted-foreground">Target {target}€</p>
          </div>
        </div>
        <p className={`text-lg font-bold ${value >= 0 ? "text-success" : "text-destructive"}`}>
          {value > 0 ? "+" : ""}{value.toFixed(0)}€
        </p>
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-secondary">
        <div className="h-full rounded-full bg-gradient-to-r from-primary to-success transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
