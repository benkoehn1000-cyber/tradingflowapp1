CREATE OR REPLACE FUNCTION public.sync_my_subscription()
RETURNS TABLE(tier text, plan text, expires_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN p.subscription_tier = 'pro' AND p.subscription_expires_at IS NOT NULL AND p.subscription_expires_at <= now() THEN 'free' ELSE p.subscription_tier END,
         p.subscription_plan, p.subscription_expires_at
  FROM public.profiles p WHERE p.id = auth.uid()
$$;