ALTER TABLE public.user_goals ADD COLUMN archived_at TIMESTAMP WITH TIME ZONE;

UPDATE public.user_goals SET archived_at = completed_at WHERE completed_at IS NOT NULL;

CREATE POLICY "Users can archive their own goals" ON public.user_goals
FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);