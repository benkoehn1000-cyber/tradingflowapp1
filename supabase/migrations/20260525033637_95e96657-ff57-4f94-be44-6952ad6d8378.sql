ALTER TABLE public.goals
  ADD COLUMN IF NOT EXISTS custom_goal_text TEXT,
  ADD COLUMN IF NOT EXISTS custom_goal_days INTEGER,
  ADD COLUMN IF NOT EXISTS custom_goal_started_at TIMESTAMPTZ;