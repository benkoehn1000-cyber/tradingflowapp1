
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TABLE public.accounts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  starting_balance NUMERIC NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'EUR',
  reset_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "accounts_select_own" ON public.accounts FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "accounts_insert_own" ON public.accounts FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "accounts_update_own" ON public.accounts FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "accounts_delete_own" ON public.accounts FOR DELETE USING (auth.uid() = user_id);

CREATE INDEX idx_accounts_user ON public.accounts(user_id);

CREATE TRIGGER update_accounts_updated_at
BEFORE UPDATE ON public.accounts
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS active_account_id UUID,
  ADD COLUMN IF NOT EXISTS account_limit INTEGER NOT NULL DEFAULT 1;

INSERT INTO public.accounts (user_id, name, starting_balance, currency, reset_at, created_at)
SELECT
  p.id,
  COALESCE(NULLIF(p.account_name, ''), 'Main'),
  COALESCE(p.starting_balance, 0),
  COALESCE(p.currency, 'EUR'),
  p.account_reset_at,
  p.created_at
FROM public.profiles p
WHERE p.account_name IS NOT NULL AND p.starting_balance IS NOT NULL;

UPDATE public.profiles p
SET active_account_id = a.id
FROM public.accounts a
WHERE a.user_id = p.id AND p.active_account_id IS NULL;
