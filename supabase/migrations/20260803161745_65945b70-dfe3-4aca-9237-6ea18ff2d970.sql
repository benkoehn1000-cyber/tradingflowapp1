
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS referral_code text;

CREATE OR REPLACE FUNCTION public.admin_user_sessions(_user_id uuid)
RETURNS TABLE(id uuid, created_at timestamptz, updated_at timestamptz, ip text, user_agent text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
  SELECT s.id, s.created_at, s.updated_at, host(s.ip)::text, s.user_agent
  FROM auth.sessions s
  WHERE s.user_id = _user_id
    AND public.has_role(auth.uid(), 'admin')
  ORDER BY s.updated_at DESC
  LIMIT 20
$$;
REVOKE EXECUTE ON FUNCTION public.admin_user_sessions(uuid) FROM anon;
