
-- Tighten cm_update so a member self-update can't change their role.
DROP POLICY IF EXISTS "cm_update" ON public.conversation_members;
CREATE POLICY "cm_update" ON public.conversation_members FOR UPDATE TO authenticated
USING (
  (user_id = auth.uid()) OR public.is_conv_admin(conversation_id, auth.uid())
)
WITH CHECK (
  -- Self-updates allowed only when not changing role; admins can change anything.
  public.is_conv_admin(conversation_id, auth.uid())
  OR (
    user_id = auth.uid()
    AND role = (
      SELECT cm.role FROM public.conversation_members cm
      WHERE cm.conversation_id = conversation_members.conversation_id
        AND cm.user_id = auth.uid()
    )
  )
);

-- The defence-in-depth trigger from the previous migration stays in place.
