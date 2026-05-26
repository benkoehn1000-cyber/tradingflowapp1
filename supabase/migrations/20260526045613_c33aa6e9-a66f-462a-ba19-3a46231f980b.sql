
-- Add account_id to trades
ALTER TABLE public.trades
  ADD COLUMN IF NOT EXISTS account_id uuid;

-- Backfill existing trades using profile.active_account_id, fall back to oldest account of user
UPDATE public.trades t
SET account_id = COALESCE(
  (SELECT p.active_account_id FROM public.profiles p WHERE p.id = t.user_id),
  (SELECT a.id FROM public.accounts a WHERE a.user_id = t.user_id ORDER BY a.created_at ASC LIMIT 1)
)
WHERE t.account_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_trades_account_id ON public.trades(account_id);
CREATE INDEX IF NOT EXISTS idx_trades_user_account ON public.trades(user_id, account_id);

-- Bump account_limit for pro users to 5; keep free users at 1
UPDATE public.profiles
SET account_limit = 5
WHERE subscription_tier = 'pro' AND (account_limit IS NULL OR account_limit < 5);

UPDATE public.profiles
SET account_limit = 1
WHERE subscription_tier = 'free' AND (account_limit IS NULL OR account_limit <> 1);
