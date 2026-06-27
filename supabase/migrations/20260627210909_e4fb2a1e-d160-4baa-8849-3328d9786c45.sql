
CREATE TABLE public.daily_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_tasks TO authenticated;
GRANT ALL ON public.daily_tasks TO service_role;
ALTER TABLE public.daily_tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own daily_tasks" ON public.daily_tasks FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.daily_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  task_id uuid NOT NULL REFERENCES public.daily_tasks(id) ON DELETE CASCADE,
  completed_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, task_id, completed_date)
);
CREATE INDEX daily_completions_user_date_idx ON public.daily_completions(user_id, completed_date);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_completions TO authenticated;
GRANT ALL ON public.daily_completions TO service_role;
ALTER TABLE public.daily_completions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own daily_completions" ON public.daily_completions FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
