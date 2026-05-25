ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS account_reset_at TIMESTAMPTZ;