
ALTER FUNCTION public.move_to_dlq(text, text, bigint, jsonb) SET search_path = public;
ALTER FUNCTION public.enqueue_email(text, jsonb) SET search_path = public;
ALTER FUNCTION public.read_email_batch(text, integer, integer) SET search_path = public;
ALTER FUNCTION public.delete_email(text, bigint) SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.conv_role(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.conv_write_policy(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_conv_admin(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_conv_member(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_conv_mod(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_conv_muted(uuid, uuid) FROM PUBLIC, anon, authenticated;

CREATE POLICY "goals_delete_own" ON public.goals
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "trade_charts_update_own" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'trade-charts' AND (auth.uid())::text = (storage.foldername(name))[1])
  WITH CHECK (bucket_id = 'trade-charts' AND (auth.uid())::text = (storage.foldername(name))[1]);

CREATE POLICY "auth_otp_aliases_service_role_all" ON public.auth_otp_aliases
  FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);
