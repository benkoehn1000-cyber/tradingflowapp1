CREATE SCHEMA IF NOT EXISTS extensions;
GRANT USAGE ON SCHEMA extensions TO postgres, anon, authenticated, service_role;
DROP EXTENSION IF EXISTS pg_net;
CREATE EXTENSION pg_net WITH SCHEMA extensions;

DO $$
DECLARE
  fn text;
  internal_fns text[] := ARRAY[
    'public.conv_role(uuid, uuid)',
    'public.conv_write_policy(uuid)',
    'public.is_conv_member(uuid, uuid)',
    'public.is_conv_admin(uuid, uuid)',
    'public.is_conv_mod(uuid, uuid)',
    'public.is_conv_muted(uuid, uuid)',
    'public.contains_banned_word(text)',
    'public.handle_new_user()',
    'public.add_user_to_global_chat()',
    'public.add_owner_as_member()',
    'public.prevent_subscription_tier_self_update()',
    'public.prevent_member_role_escalation()',
    'public.enforce_chat_profanity()',
    'public.update_updated_at_column()',
    'public.enqueue_email(text, jsonb)',
    'public.read_email_batch(text, integer, integer)',
    'public.delete_email(text, bigint)',
    'public.move_to_dlq(text, text, bigint, jsonb)'
  ];
BEGIN
  FOREACH fn IN ARRAY internal_fns LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', fn);
  END LOOP;
END $$;

GRANT EXECUTE ON FUNCTION public.delete_my_account()                  TO authenticated;
GRANT EXECUTE ON FUNCTION public.transfer_group_ownership(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_public_profiles(text, uuid)   TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_profiles(uuid[])          TO authenticated;
GRANT EXECUTE ON FUNCTION public.username_available(text)             TO authenticated;