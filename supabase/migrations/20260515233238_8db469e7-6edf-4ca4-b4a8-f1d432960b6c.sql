ALTER TABLE public.trades
  ADD COLUMN IF NOT EXISTS take_profits numeric[],
  ADD COLUMN IF NOT EXISTS tags text[];