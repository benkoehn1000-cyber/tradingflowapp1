
-- Replace the SECURITY DEFINER view with explicit RPCs (safer for the linter)
DROP VIEW IF EXISTS public.public_profiles;

CREATE OR REPLACE FUNCTION public.get_public_profiles(_ids uuid[])
RETURNS TABLE(
  id uuid,
  username text,
  display_name text,
  avatar_url text,
  is_online boolean,
  last_seen timestamptz,
  subscription_tier text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT p.id, p.username, p.display_name, p.avatar_url, p.is_online, p.last_seen, p.subscription_tier
  FROM public.profiles p
  WHERE p.id = ANY(_ids)
$$;
REVOKE EXECUTE ON FUNCTION public.get_public_profiles(uuid[]) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.get_public_profiles(uuid[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.search_public_profiles(_q text, _exclude uuid)
RETURNS TABLE(
  id uuid,
  username text,
  display_name text,
  avatar_url text,
  is_online boolean,
  last_seen timestamptz,
  subscription_tier text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT p.id, p.username, p.display_name, p.avatar_url, p.is_online, p.last_seen, p.subscription_tier
  FROM public.profiles p
  WHERE (p.display_name ILIKE '%' || _q || '%' OR p.username ILIKE '%' || _q || '%')
    AND p.id <> _exclude
  LIMIT 20
$$;
REVOKE EXECUTE ON FUNCTION public.search_public_profiles(text, uuid) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.search_public_profiles(text, uuid) TO authenticated;

-- Restrict UPDATE on profiles to safe columns. account_limit / subscription_tier
-- can no longer be set by the client directly — those need a server function.
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT  UPDATE (
  display_name,
  avatar_url,
  username,
  birthdate,
  country,
  onboarding_completed,
  onboarding_data,
  news_prefs,
  is_online,
  last_seen,
  two_factor_email_enabled,
  active_account_id,
  display_name_change_count,
  account_name,
  starting_balance,
  currency,
  account_reset_at
) ON public.profiles TO authenticated;

-- Prevent users from self-promoting in a group
CREATE OR REPLACE FUNCTION public.prevent_member_role_escalation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role
     AND NOT public.is_conv_admin(NEW.conversation_id, auth.uid()) THEN
    RAISE EXCEPTION 'Only group admins can change member roles';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.prevent_member_role_escalation() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS conv_members_role_guard ON public.conversation_members;
CREATE TRIGGER conv_members_role_guard
BEFORE UPDATE ON public.conversation_members
FOR EACH ROW EXECUTE FUNCTION public.prevent_member_role_escalation();
