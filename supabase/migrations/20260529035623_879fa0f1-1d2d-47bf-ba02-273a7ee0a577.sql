-- 1) Add write_policy to conversations (who can post messages)
ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS write_policy text NOT NULL DEFAULT 'all_members';

ALTER TABLE public.conversations
  DROP CONSTRAINT IF EXISTS conversations_write_policy_check;
ALTER TABLE public.conversations
  ADD CONSTRAINT conversations_write_policy_check
  CHECK (write_policy IN ('all_members','admins_only'));

-- 2) Helper: get conversation write policy
CREATE OR REPLACE FUNCTION public.conv_write_policy(_conv uuid)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT write_policy FROM public.conversations WHERE id = _conv
$$;

-- 3) Update message insert policy to respect write_policy
DROP POLICY IF EXISTS msg_insert ON public.messages;
CREATE POLICY msg_insert ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND public.is_conv_member(conversation_id, auth.uid())
    AND NOT public.is_conv_muted(conversation_id, auth.uid())
    AND (
      public.conv_write_policy(conversation_id) = 'all_members'
      OR public.is_conv_mod(conversation_id, auth.uid())
    )
  );

-- 4) Transfer ownership RPC (only current owner may call)
CREATE OR REPLACE FUNCTION public.transfer_group_ownership(_conv uuid, _new_owner uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  current_owner uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT owner_id INTO current_owner FROM public.conversations WHERE id = _conv;
  IF current_owner IS NULL OR current_owner <> auth.uid() THEN
    RAISE EXCEPTION 'Only the current owner can transfer ownership';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.conversation_members
    WHERE conversation_id = _conv AND user_id = _new_owner AND banned = false
  ) THEN
    RAISE EXCEPTION 'New owner must be a member of the group';
  END IF;

  UPDATE public.conversations SET owner_id = _new_owner, updated_at = now() WHERE id = _conv;
  UPDATE public.conversation_members SET role = 'admin'
    WHERE conversation_id = _conv AND user_id = current_owner;
  UPDATE public.conversation_members SET role = 'owner'
    WHERE conversation_id = _conv AND user_id = _new_owner;
END;
$$;

GRANT EXECUTE ON FUNCTION public.transfer_group_ownership(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.conv_write_policy(uuid) TO authenticated;
