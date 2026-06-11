
-- 1) PROFILES
DROP POLICY IF EXISTS "profiles_select_authenticated" ON public.profiles;

CREATE OR REPLACE VIEW public.public_profiles AS
SELECT id, username, display_name, avatar_url, is_online, last_seen, subscription_tier, created_at, updated_at
FROM public.profiles;
ALTER VIEW public.public_profiles SET (security_invoker = off);
GRANT SELECT ON public.public_profiles TO authenticated, anon;

-- 2) CONVERSATIONS
DROP POLICY IF EXISTS "conv_select" ON public.conversations;
CREATE POLICY "conv_select" ON public.conversations FOR SELECT TO authenticated
USING (
  type = 'global'
  OR (type = 'group' AND visibility = 'public')
  OR public.is_conv_member(id, auth.uid())
);

-- 3) GROUP INVITES
DROP POLICY IF EXISTS "inv_select" ON public.group_invites;
CREATE POLICY "inv_select" ON public.group_invites FOR SELECT TO authenticated
USING (public.is_conv_member(conversation_id, auth.uid()));

-- 4) SECURITY DEFINER helpers — not callable from API
REVOKE EXECUTE ON FUNCTION public.conv_role(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.conv_write_policy(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_conv_admin(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_conv_member(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_conv_mod(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_conv_muted(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.contains_banned_word(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.add_owner_as_member() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.add_user_to_global_chat() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enforce_chat_profanity() FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.username_available(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.username_available(text) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.delete_my_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.transfer_group_ownership(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transfer_group_ownership(uuid, uuid) TO authenticated;

-- 5) STORAGE policies
DROP POLICY IF EXISTS "trade-audio read" ON storage.objects;
CREATE POLICY "trade_audio_select_own" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'trade-audio' AND (storage.foldername(name))[1] = (auth.uid())::text);

DROP POLICY IF EXISTS "trade_charts_select_own" ON storage.objects;
CREATE POLICY "trade_charts_select_own" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'trade-charts' AND (storage.foldername(name))[1] = (auth.uid())::text);

DROP POLICY IF EXISTS "chat_media_read" ON storage.objects;
CREATE POLICY "chat_media_read" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'chat-media');

DROP POLICY IF EXISTS "trade_charts_insert_own" ON storage.objects;
CREATE POLICY "trade_charts_insert_own" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'trade-charts' AND (auth.uid())::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "trade_charts_delete_own" ON storage.objects;
CREATE POLICY "trade_charts_delete_own" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'trade-charts' AND (auth.uid())::text = (storage.foldername(name))[1]);
