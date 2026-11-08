CREATE OR REPLACE FUNCTION public.redeem_group_invite(_code text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_user uuid := auth.uid(); v_inv public.group_invites%ROWTYPE; v_tier text;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT subscription_tier INTO v_tier FROM public.profiles WHERE id = v_user;
  IF v_tier IS DISTINCT FROM 'pro' THEN RAISE EXCEPTION 'Pro subscription required'; END IF;
  IF _code IS NULL OR length(_code) > 128 OR length(_code) < 1 THEN RAISE EXCEPTION 'Invalid invite code'; END IF;
  SELECT * INTO v_inv FROM public.group_invites WHERE code = _code FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid invite code'; END IF;
  IF EXISTS (SELECT 1 FROM public.conversation_members WHERE conversation_id=v_inv.conversation_id AND user_id=v_user AND banned) THEN RAISE EXCEPTION 'Access denied'; END IF;
  IF EXISTS (SELECT 1 FROM public.conversation_members WHERE conversation_id=v_inv.conversation_id AND user_id=v_user AND NOT banned) THEN RETURN v_inv.conversation_id; END IF;
  IF v_inv.expires_at IS NOT NULL AND v_inv.expires_at <= now() THEN RAISE EXCEPTION 'This invite has expired'; END IF;
  IF v_inv.max_uses IS NOT NULL AND v_inv.uses >= v_inv.max_uses THEN RAISE EXCEPTION 'This invite is no longer valid'; END IF;
  INSERT INTO public.conversation_members (conversation_id,user_id,role) VALUES (v_inv.conversation_id,v_user,'member') ON CONFLICT (conversation_id,user_id) DO NOTHING;
  IF FOUND THEN UPDATE public.group_invites SET uses=uses+1 WHERE id=v_inv.id; END IF;
  RETURN v_inv.conversation_id;
END $$;
REVOKE ALL ON FUNCTION public.redeem_group_invite(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_group_invite(text) TO authenticated, service_role;
DROP POLICY IF EXISTS cm_insert_self ON public.conversation_members;
CREATE POLICY cm_insert_self ON public.conversation_members FOR INSERT TO authenticated WITH CHECK (
  public.is_conv_admin(conversation_id,auth.uid()) OR (
    user_id=auth.uid() AND role='member' AND NOT banned AND muted_until IS NULL
    AND EXISTS (SELECT 1 FROM public.conversations c WHERE c.id=conversation_id AND c.type='group' AND c.visibility='public')
  )
);
DROP POLICY IF EXISTS inv_select ON public.group_invites;
CREATE POLICY inv_select ON public.group_invites FOR SELECT TO authenticated USING (public.is_conv_admin(conversation_id,auth.uid()));