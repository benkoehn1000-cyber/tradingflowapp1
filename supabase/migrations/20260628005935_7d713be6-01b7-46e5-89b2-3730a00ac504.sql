ALTER TABLE public.daily_tasks
  ADD COLUMN IF NOT EXISTS list_id uuid,
  ADD COLUMN IF NOT EXISTS list_title text;

CREATE INDEX IF NOT EXISTS daily_tasks_list_id_idx ON public.daily_tasks(list_id);