CREATE OR REPLACE FUNCTION public.prevent_subscription_tier_self_update()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.role() = 'service_role' OR (auth.uid() IS NULL AND current_user = 'postgres') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.subscription_tier <> 'free' OR NEW.subscription_plan IS NOT NULL OR NEW.subscription_expires_at IS NOT NULL THEN RAISE EXCEPTION 'Subscription fields are server managed'; END IF;
  ELSIF NEW.subscription_tier IS DISTINCT FROM OLD.subscription_tier OR NEW.subscription_plan IS DISTINCT FROM OLD.subscription_plan OR NEW.subscription_expires_at IS DISTINCT FROM OLD.subscription_expires_at THEN
    IF NOT (pg_trigger_depth() > 1 AND NEW.subscription_tier = 'free' AND OLD.subscription_expires_at <= now() AND NEW.subscription_plan IS NOT DISTINCT FROM OLD.subscription_plan AND NEW.subscription_expires_at IS NOT DISTINCT FROM OLD.subscription_expires_at) THEN RAISE EXCEPTION 'Subscription fields are server managed'; END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS profiles_prevent_tier_self_update ON public.profiles;
CREATE TRIGGER profiles_prevent_tier_self_update BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.prevent_subscription_tier_self_update();
CREATE OR REPLACE FUNCTION public.prevent_member_role_escalation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.role() = 'service_role' OR auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    IF pg_trigger_depth() > 1 THEN RETURN NEW; END IF;
    IF NOT public.is_conv_admin(NEW.conversation_id, auth.uid()) AND (NEW.role <> 'member' OR NEW.banned OR NEW.muted_until IS NOT NULL) THEN RAISE EXCEPTION 'Only group admins can set member privileges'; END IF;
  ELSE
    IF NEW.conversation_id IS DISTINCT FROM OLD.conversation_id OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN RAISE EXCEPTION 'Membership identity cannot change'; END IF;
    IF NOT public.is_conv_admin(OLD.conversation_id, auth.uid()) AND (NEW.role IS DISTINCT FROM OLD.role OR NEW.banned IS DISTINCT FROM OLD.banned OR NEW.muted_until IS DISTINCT FROM OLD.muted_until) THEN RAISE EXCEPTION 'Only group admins can change member privileges'; END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS conv_members_role_guard ON public.conversation_members;
CREATE TRIGGER conv_members_role_guard BEFORE INSERT OR UPDATE ON public.conversation_members FOR EACH ROW EXECUTE FUNCTION public.prevent_member_role_escalation();
GRANT EXECUTE ON FUNCTION public.is_conv_muted(uuid,uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.admin_user_sessions(uuid), public.apply_creator_code(text), public.sync_my_subscription(), public.delete_my_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_user_sessions(uuid), public.apply_creator_code(text), public.sync_my_subscription(), public.delete_my_account() TO authenticated, service_role;