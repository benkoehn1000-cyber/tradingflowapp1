CREATE TABLE public.user_goals (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  title text NOT NULL,
  completed_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.user_goals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user_goals_select_own" ON public.user_goals FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "user_goals_insert_own" ON public.user_goals FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "user_goals_update_own" ON public.user_goals FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "user_goals_delete_own" ON public.user_goals FOR DELETE USING (auth.uid() = user_id);

CREATE INDEX idx_user_goals_user ON public.user_goals(user_id, created_at DESC);