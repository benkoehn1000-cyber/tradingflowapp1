ALTER TABLE public.user_goals
  ADD COLUMN IF NOT EXISTS target_days integer NOT NULL DEFAULT 30;

CREATE TABLE IF NOT EXISTS public.user_goal_checkins (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  goal_id uuid NOT NULL REFERENCES public.user_goals(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  day date NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
  passed boolean NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (goal_id, day)
);

ALTER TABLE public.user_goal_checkins ENABLE ROW LEVEL SECURITY;

CREATE POLICY "goal_checkins_select_own" ON public.user_goal_checkins FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "goal_checkins_insert_own" ON public.user_goal_checkins FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "goal_checkins_update_own" ON public.user_goal_checkins FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "goal_checkins_delete_own" ON public.user_goal_checkins FOR DELETE USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_goal_checkins_goal ON public.user_goal_checkins(goal_id, day DESC);