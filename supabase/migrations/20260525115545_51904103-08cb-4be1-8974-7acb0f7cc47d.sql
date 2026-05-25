
-- Extend profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS username text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_online boolean NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_seen timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_unique ON public.profiles (lower(username)) WHERE username IS NOT NULL;

-- Allow authenticated users to see basic profile info of others (for chat user search & avatars)
DROP POLICY IF EXISTS profiles_select_authenticated ON public.profiles;
CREATE POLICY profiles_select_authenticated ON public.profiles
  FOR SELECT TO authenticated USING (true);

-- =====================
-- conversations
-- =====================
CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('dm','global','group')),
  name text,
  image_url text,
  description text,
  visibility text NOT NULL DEFAULT 'public' CHECK (visibility IN ('public','private','invite_only')),
  owner_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.conversation_members (
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner','admin','mod','member')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  last_read_at timestamptz NOT NULL DEFAULT now(),
  muted_until timestamptz,
  banned boolean NOT NULL DEFAULT false,
  PRIMARY KEY (conversation_id, user_id)
);

CREATE INDEX IF NOT EXISTS conv_members_user_idx ON public.conversation_members(user_id);

CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL,
  content text,
  image_url text,
  reply_to_id uuid REFERENCES public.messages(id) ON DELETE SET NULL,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS messages_conv_created_idx ON public.messages(conversation_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.group_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE,
  max_uses integer,
  uses integer NOT NULL DEFAULT 0,
  expires_at timestamptz,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_blocks (
  blocker_id uuid NOT NULL,
  blocked_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id)
);

-- =====================
-- Helper functions (SECURITY DEFINER, avoid RLS recursion)
-- =====================
CREATE OR REPLACE FUNCTION public.is_conv_member(_conv uuid, _user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.conversation_members
    WHERE conversation_id = _conv AND user_id = _user AND banned = false
  ) OR EXISTS (
    SELECT 1 FROM public.conversations WHERE id = _conv AND type = 'global'
  );
$$;

CREATE OR REPLACE FUNCTION public.conv_role(_conv uuid, _user uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role FROM public.conversation_members
  WHERE conversation_id = _conv AND user_id = _user
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_conv_admin(_conv uuid, _user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.conv_role(_conv, _user) IN ('owner','admin');
$$;

CREATE OR REPLACE FUNCTION public.is_conv_mod(_conv uuid, _user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.conv_role(_conv, _user) IN ('owner','admin','mod');
$$;

-- =====================
-- RLS
-- =====================
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;

-- conversations
DROP POLICY IF EXISTS conv_select ON public.conversations;
CREATE POLICY conv_select ON public.conversations FOR SELECT TO authenticated
  USING (
    type = 'global'
    OR (type = 'group' AND visibility IN ('public','private'))
    OR public.is_conv_member(id, auth.uid())
  );

DROP POLICY IF EXISTS conv_insert ON public.conversations;
CREATE POLICY conv_insert ON public.conversations FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = owner_id AND type IN ('dm','group'));

DROP POLICY IF EXISTS conv_update ON public.conversations;
CREATE POLICY conv_update ON public.conversations FOR UPDATE TO authenticated
  USING (public.is_conv_admin(id, auth.uid()))
  WITH CHECK (public.is_conv_admin(id, auth.uid()));

DROP POLICY IF EXISTS conv_delete ON public.conversations;
CREATE POLICY conv_delete ON public.conversations FOR DELETE TO authenticated
  USING (owner_id = auth.uid());

-- conversation_members
DROP POLICY IF EXISTS cm_select ON public.conversation_members;
CREATE POLICY cm_select ON public.conversation_members FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_conv_member(conversation_id, auth.uid())
    OR EXISTS (SELECT 1 FROM public.conversations c WHERE c.id = conversation_id AND c.type = 'global')
  );

DROP POLICY IF EXISTS cm_insert_self ON public.conversation_members;
CREATE POLICY cm_insert_self ON public.conversation_members FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    OR public.is_conv_admin(conversation_id, auth.uid())
  );

DROP POLICY IF EXISTS cm_update ON public.conversation_members;
CREATE POLICY cm_update ON public.conversation_members FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_conv_admin(conversation_id, auth.uid()))
  WITH CHECK (user_id = auth.uid() OR public.is_conv_admin(conversation_id, auth.uid()));

DROP POLICY IF EXISTS cm_delete ON public.conversation_members;
CREATE POLICY cm_delete ON public.conversation_members FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.is_conv_admin(conversation_id, auth.uid()));

-- messages
DROP POLICY IF EXISTS msg_select ON public.messages;
CREATE POLICY msg_select ON public.messages FOR SELECT TO authenticated
  USING (public.is_conv_member(conversation_id, auth.uid()));

DROP POLICY IF EXISTS msg_insert ON public.messages;
CREATE POLICY msg_insert ON public.messages FOR INSERT TO authenticated
  WITH CHECK (sender_id = auth.uid() AND public.is_conv_member(conversation_id, auth.uid()));

DROP POLICY IF EXISTS msg_update ON public.messages;
CREATE POLICY msg_update ON public.messages FOR UPDATE TO authenticated
  USING (sender_id = auth.uid() OR public.is_conv_mod(conversation_id, auth.uid()))
  WITH CHECK (sender_id = auth.uid() OR public.is_conv_mod(conversation_id, auth.uid()));

DROP POLICY IF EXISTS msg_delete ON public.messages;
CREATE POLICY msg_delete ON public.messages FOR DELETE TO authenticated
  USING (sender_id = auth.uid() OR public.is_conv_mod(conversation_id, auth.uid()));

-- group_invites
DROP POLICY IF EXISTS inv_select ON public.group_invites;
CREATE POLICY inv_select ON public.group_invites FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS inv_insert ON public.group_invites;
CREATE POLICY inv_insert ON public.group_invites FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid() AND public.is_conv_admin(conversation_id, auth.uid()));

DROP POLICY IF EXISTS inv_update ON public.group_invites;
CREATE POLICY inv_update ON public.group_invites FOR UPDATE TO authenticated
  USING (public.is_conv_admin(conversation_id, auth.uid()))
  WITH CHECK (public.is_conv_admin(conversation_id, auth.uid()));

DROP POLICY IF EXISTS inv_delete ON public.group_invites;
CREATE POLICY inv_delete ON public.group_invites FOR DELETE TO authenticated
  USING (public.is_conv_admin(conversation_id, auth.uid()));

-- user_blocks
DROP POLICY IF EXISTS blk_all ON public.user_blocks;
CREATE POLICY blk_all ON public.user_blocks FOR ALL TO authenticated
  USING (blocker_id = auth.uid()) WITH CHECK (blocker_id = auth.uid());

-- =====================
-- Triggers
-- =====================
DROP TRIGGER IF EXISTS conv_updated_at ON public.conversations;
CREATE TRIGGER conv_updated_at BEFORE UPDATE ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Auto-add owner as a member when a conversation is created
CREATE OR REPLACE FUNCTION public.add_owner_as_member()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.type IN ('group','dm') AND NEW.owner_id IS NOT NULL THEN
    INSERT INTO public.conversation_members (conversation_id, user_id, role)
    VALUES (NEW.id, NEW.owner_id, CASE WHEN NEW.type = 'group' THEN 'owner' ELSE 'member' END)
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS conv_add_owner ON public.conversations;
CREATE TRIGGER conv_add_owner AFTER INSERT ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.add_owner_as_member();

-- Auto-add new users as members of global chat
CREATE OR REPLACE FUNCTION public.add_user_to_global_chat()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g uuid;
BEGIN
  SELECT id INTO g FROM public.conversations WHERE type = 'global' LIMIT 1;
  IF g IS NOT NULL THEN
    INSERT INTO public.conversation_members (conversation_id, user_id, role)
    VALUES (g, NEW.id, 'member') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS profiles_add_global ON public.profiles;
CREATE TRIGGER profiles_add_global AFTER INSERT ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.add_user_to_global_chat();

-- =====================
-- Seed global conversation
-- =====================
INSERT INTO public.conversations (type, name, description, visibility)
SELECT 'global','Global Chat','Open chat for the whole Trading Journey community','public'
WHERE NOT EXISTS (SELECT 1 FROM public.conversations WHERE type = 'global');

-- Backfill existing users into global chat
INSERT INTO public.conversation_members (conversation_id, user_id, role)
SELECT (SELECT id FROM public.conversations WHERE type = 'global' LIMIT 1), p.id, 'member'
FROM public.profiles p
ON CONFLICT DO NOTHING;

-- =====================
-- Realtime
-- =====================
ALTER TABLE public.messages REPLICA IDENTITY FULL;
ALTER TABLE public.conversation_members REPLICA IDENTITY FULL;
ALTER TABLE public.conversations REPLICA IDENTITY FULL;
ALTER TABLE public.profiles REPLICA IDENTITY FULL;

DO $$ BEGIN
  EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.messages';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.conversation_members';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.conversations';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- =====================
-- Storage bucket: chat-media
-- =====================
INSERT INTO storage.buckets (id, name, public)
VALUES ('chat-media','chat-media', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS chat_media_read ON storage.objects;
CREATE POLICY chat_media_read ON storage.objects FOR SELECT
  USING (bucket_id = 'chat-media');

DROP POLICY IF EXISTS chat_media_insert ON storage.objects;
CREATE POLICY chat_media_insert ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'chat-media' AND auth.uid()::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS chat_media_delete ON storage.objects;
CREATE POLICY chat_media_delete ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'chat-media' AND auth.uid()::text = (storage.foldername(name))[1]);
