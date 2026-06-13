
-- 1. Search_path hardening
ALTER FUNCTION public.contains_banned_word(text) SET search_path = public;
ALTER FUNCTION public.update_updated_at_column() SET search_path = public;
ALTER FUNCTION public.enqueue_email(text, jsonb) SET search_path = pgmq, public;
ALTER FUNCTION public.delete_email(text, bigint) SET search_path = pgmq, public;
ALTER FUNCTION public.read_email_batch(text, integer, integer) SET search_path = pgmq, public;
ALTER FUNCTION public.move_to_dlq(text, text, bigint, jsonb) SET search_path = pgmq, public;

-- 2. Revoke EXECUTE on all SECURITY DEFINER funcs, then re-grant the RPC ones
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prosecdef = true
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', r.sig);
  END LOOP;
END$$;

GRANT EXECUTE ON FUNCTION public.username_available(text) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.search_public_profiles(text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_profiles(uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;
GRANT EXECUTE ON FUNCTION public.transfer_group_ownership(uuid, uuid) TO authenticated;

-- 3. Prevent users from updating their own subscription_tier
CREATE OR REPLACE FUNCTION public.prevent_subscription_tier_self_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.subscription_tier IS DISTINCT FROM OLD.subscription_tier
     AND auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'subscription_tier cannot be changed by the user';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.prevent_subscription_tier_self_update() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS profiles_prevent_tier_self_update ON public.profiles;
CREATE TRIGGER profiles_prevent_tier_self_update
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.prevent_subscription_tier_self_update();

-- 4. Restrict conversation_members self-join
DROP POLICY IF EXISTS cm_insert_self ON public.conversation_members;
CREATE POLICY cm_insert_self ON public.conversation_members
FOR INSERT TO authenticated
WITH CHECK (
  public.is_conv_admin(conversation_id, auth.uid())
  OR (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = conversation_id
        AND c.type <> 'dm'
        AND (
          c.visibility = 'public'
          OR EXISTS (
            SELECT 1 FROM public.group_invites gi
            WHERE gi.conversation_id = c.id
              AND (gi.expires_at IS NULL OR gi.expires_at > now())
              AND (gi.max_uses IS NULL OR gi.uses < gi.max_uses)
          )
        )
    )
  )
);

-- 5. chat-media storage policies (bucket is now private; toggled via the API).
-- Path schemes:
--   avatars/{user_id}/...                   -- profile pictures, any signed-in user can read
--   groups/{conversation_id}/{user_id}/...  -- group images, conv members can read
--   chat/{conversation_id}/{user_id}/...    -- chat attachments, conv members can read
DROP POLICY IF EXISTS chat_media_read ON storage.objects;
DROP POLICY IF EXISTS chat_media_insert ON storage.objects;
DROP POLICY IF EXISTS chat_media_delete ON storage.objects;
DROP POLICY IF EXISTS chat_media_update ON storage.objects;

CREATE POLICY chat_media_read ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'chat-media' AND (
    (storage.foldername(name))[1] = 'avatars'
    OR (
      (storage.foldername(name))[1] IN ('chat','groups')
      AND public.is_conv_member(((storage.foldername(name))[2])::uuid, auth.uid())
    )
  )
);

CREATE POLICY chat_media_insert ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'chat-media' AND (
    (
      (storage.foldername(name))[1] = 'avatars'
      AND (storage.foldername(name))[2] = auth.uid()::text
    )
    OR (
      (storage.foldername(name))[1] IN ('chat','groups')
      AND (storage.foldername(name))[3] = auth.uid()::text
      AND public.is_conv_member(((storage.foldername(name))[2])::uuid, auth.uid())
    )
  )
);

CREATE POLICY chat_media_update ON storage.objects
FOR UPDATE TO authenticated
USING (
  bucket_id = 'chat-media' AND (
    ((storage.foldername(name))[1] = 'avatars' AND (storage.foldername(name))[2] = auth.uid()::text)
    OR (
      (storage.foldername(name))[1] IN ('chat','groups')
      AND (storage.foldername(name))[3] = auth.uid()::text
    )
  )
);

CREATE POLICY chat_media_delete ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'chat-media' AND (
    ((storage.foldername(name))[1] = 'avatars' AND (storage.foldername(name))[2] = auth.uid()::text)
    OR (
      (storage.foldername(name))[1] IN ('chat','groups')
      AND (storage.foldername(name))[3] = auth.uid()::text
    )
  )
);
