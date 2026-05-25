
-- Update is_conv_member to also exclude banned users in global chat
CREATE OR REPLACE FUNCTION public.is_conv_member(_conv uuid, _user uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT (
    EXISTS (
      SELECT 1 FROM public.conversation_members
      WHERE conversation_id = _conv AND user_id = _user AND banned = false
    )
    OR (
      EXISTS (SELECT 1 FROM public.conversations WHERE id = _conv AND type = 'global')
      AND NOT EXISTS (
        SELECT 1 FROM public.conversation_members
        WHERE conversation_id = _conv AND user_id = _user AND banned = true
      )
    )
  );
$$;

-- Mute helper
CREATE OR REPLACE FUNCTION public.is_conv_muted(_conv uuid, _user uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.conversation_members
    WHERE conversation_id = _conv AND user_id = _user
      AND muted_until IS NOT NULL AND muted_until > now()
  );
$$;

-- Block muted users from inserting messages
DROP POLICY IF EXISTS msg_insert ON public.messages;
CREATE POLICY msg_insert ON public.messages
FOR INSERT TO authenticated
WITH CHECK (
  sender_id = auth.uid()
  AND public.is_conv_member(conversation_id, auth.uid())
  AND NOT public.is_conv_muted(conversation_id, auth.uid())
);
