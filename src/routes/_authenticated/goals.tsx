import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Flame, Trophy, Target as TargetIcon, Calendar, Sparkles } from "lucide-react";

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

function GoalsPage() {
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

  // Custom goal countdown
  const customText = goal?.custom_goal_text ?? null;
  const customDays = goal?.custom_goal_days ?? null;
  const customStart = goal?.custom_goal_started_at ? new Date(goal.custom_goal_started_at) : null;
  let daysLeft: number | null = null;
  let progressPct = 0;
  if (customStart && customDays) {
    const elapsedMs = Date.now() - customStart.getTime();
    const elapsedDays = elapsedMs / (1000 * 60 * 60 * 24);
    daysLeft = Math.max(0, Math.ceil(customDays - elapsedDays));
    progressPct = Math.max(0, Math.min(100, (elapsedDays / customDays) * 100));
  }

  return (
    <div className="px-5 pt-14">
      <div className="mb-6">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Performance</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">Goals</h1>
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
                <div
                  className="h-full rounded-full bg-gradient-to-r from-primary to-success transition-all"
                  style={{ width: `${progressPct}%` }}
                />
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
