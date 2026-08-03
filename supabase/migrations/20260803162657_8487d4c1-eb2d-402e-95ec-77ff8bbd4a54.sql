ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS subscription_plan text,
  ADD COLUMN IF NOT EXISTS subscription_expires_at timestamptz;

CREATE OR REPLACE FUNCTION public.sync_my_subscription()
RETURNS TABLE(tier text, plan text, expires_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RETURN; END IF;

  UPDATE public.profiles p
    SET subscription_tier = 'free'
  WHERE p.id = uid
    AND p.subscription_tier = 'pro'
    AND p.subscription_expires_at IS NOT NULL
    AND p.subscription_expires_at <= now();

  RETURN QUERY
    SELECT p.subscription_tier, p.subscription_plan, p.subscription_expires_at
    FROM public.profiles p WHERE p.id = uid;
END; $$;

GRANT EXECUTE ON FUNCTION public.sync_my_subscription() TO authenticated;