
-- Strikes table
CREATE TABLE IF NOT EXISTS public.user_strikes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  conversation_id uuid,
  reason text,
  content_snippet text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS user_strikes_user_idx ON public.user_strikes (user_id, created_at DESC);

ALTER TABLE public.user_strikes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS strikes_select_own ON public.user_strikes;
CREATE POLICY strikes_select_own ON public.user_strikes
FOR SELECT TO authenticated
USING (user_id = auth.uid());

-- Banned words list (lowercase). Easy to extend.
CREATE OR REPLACE FUNCTION public.contains_banned_word(_text text)
RETURNS boolean
LANGUAGE plpgsql IMMUTABLE
AS $$
DECLARE
  lower_text text;
  bad text;
  words text[] := ARRAY[
    'fuck','fuck you','fucker','motherfucker','shit','bitch','asshole','cunt','dick','pussy','bastard',
    'nigger','nigga','faggot','retard','whore','slut',
    'hurensohn','huren','wichser','arschloch','schlampe','fotze','nutte','missgeburt','behindert','spast','spasti'
  ];
BEGIN
  IF _text IS NULL THEN RETURN false; END IF;
  lower_text := lower(_text);
  FOREACH bad IN ARRAY words LOOP
    IF lower_text ~ ('(^|[^a-z0-9])' || bad || '([^a-z0-9]|$)') THEN
      RETURN true;
    END IF;
  END LOOP;
  RETURN false;
END;
$$;

-- Trigger function: block message, record strike, auto-mute after 6 strikes / 24h
CREATE OR REPLACE FUNCTION public.enforce_chat_profanity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  recent_strikes integer;
BEGIN
  IF NEW.content IS NULL OR NOT public.contains_banned_word(NEW.content) THEN
    RETURN NEW;
  END IF;

  -- Record the strike
  INSERT INTO public.user_strikes (user_id, conversation_id, reason, content_snippet)
  VALUES (NEW.sender_id, NEW.conversation_id, 'profanity', left(NEW.content, 200));

  -- Count strikes in the last 24h (including the one we just inserted)
  SELECT count(*) INTO recent_strikes
  FROM public.user_strikes
  WHERE user_id = NEW.sender_id
    AND created_at > now() - interval '24 hours';

  -- After 6 strikes in 24h, auto-mute for 24h in this conversation
  IF recent_strikes >= 6 THEN
    INSERT INTO public.conversation_members (conversation_id, user_id, role, muted_until)
    VALUES (NEW.conversation_id, NEW.sender_id, 'member', now() + interval '24 hours')
    ON CONFLICT (conversation_id, user_id)
    DO UPDATE SET muted_until = now() + interval '24 hours';

    RAISE EXCEPTION 'BLOCKED_AUTO_MUTE: Du wurdest wegen wiederholter Sprachverstöße für 24 Stunden stummgeschaltet.';
  END IF;

  RAISE EXCEPTION 'BLOCKED_PROFANITY: Diese Nachricht enthält verbotene Wörter und wurde blockiert (% / 6 Verstöße in 24h).', recent_strikes;
END;
$$;

DROP TRIGGER IF EXISTS messages_profanity_filter ON public.messages;
CREATE TRIGGER messages_profanity_filter
BEFORE INSERT ON public.messages
FOR EACH ROW
EXECUTE FUNCTION public.enforce_chat_profanity();
