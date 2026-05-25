
-- Improved banned word detection: normalize leetspeak + repeated chars, allow abbreviations
CREATE OR REPLACE FUNCTION public.contains_banned_word(_text text)
RETURNS boolean
LANGUAGE plpgsql IMMUTABLE
SET search_path = public
AS $$
DECLARE
  norm text;
  bad text;
  -- Full words / phrases (matched as whole tokens after normalization)
  words text[] := ARRAY[
    -- English
    'fuck','fuckyou','fucker','motherfucker','shit','bitch','asshole','cunt','dick','pussy','bastard',
    'nigger','nigga','niggers','niggas','faggot','fag','retard','whore','slut','kike','chink','spic',
    -- German
    'hurensohn','hurensohne','hurensohnn','huren','hure','wichser','wixer','arschloch','arschlöcher',
    'schlampe','fotze','votze','nutte','missgeburt','behindert','spast','spasti','spasten',
    'kanake','kanacke','neger','schwuchtel','schwanzlutscher','fickdich','verpissdich','drecksau',
    'mistkerl','idiot','vollidiot'
  ];
  -- Short abbreviations: must match as standalone token
  abbrev text[] := ARRAY['hs','sob','stfu','gtfo','kys','fu','fck'];
BEGIN
  IF _text IS NULL THEN RETURN false; END IF;

  -- 1) lowercase
  norm := lower(_text);

  -- 2) leetspeak substitutions
  norm := translate(norm, '0134578@$!', 'oieasrt@si');
  norm := replace(norm, '@', 'a');
  norm := replace(norm, '$', 's');
  norm := replace(norm, '!', 'i');

  -- 3) collapse repeated letters (aaaa -> a) to catch "fuuuuck"
  norm := regexp_replace(norm, '(.)\1+', '\1', 'g');

  -- 4) drop everything that isn't a-z or space (removes punctuation like f*ck -> fck)
  norm := regexp_replace(norm, '[^a-z ]+', '', 'g');

  -- 5) collapse multiple spaces
  norm := regexp_replace(norm, '\s+', ' ', 'g');

  FOREACH bad IN ARRAY words LOOP
    -- after collapsing repeats, the dictionary word also needs the same collapse
    IF norm ~ ('(^|[^a-z])' || regexp_replace(bad, '(.)\1+', '\1', 'g') || '([^a-z]|$)') THEN
      RETURN true;
    END IF;
  END LOOP;

  FOREACH bad IN ARRAY abbrev LOOP
    IF norm ~ ('(^|[^a-z])' || bad || '([^a-z]|$)') THEN
      RETURN true;
    END IF;
  END LOOP;

  RETURN false;
END;
$$;

-- Lower threshold to 3 strikes (= 2 warnings, then mute on the 3rd)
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

  INSERT INTO public.user_strikes (user_id, conversation_id, reason, content_snippet)
  VALUES (NEW.sender_id, NEW.conversation_id, 'profanity', left(NEW.content, 200));

  SELECT count(*) INTO recent_strikes
  FROM public.user_strikes
  WHERE user_id = NEW.sender_id
    AND created_at > now() - interval '24 hours';

  IF recent_strikes >= 3 THEN
    INSERT INTO public.conversation_members (conversation_id, user_id, role, muted_until)
    VALUES (NEW.conversation_id, NEW.sender_id, 'member', now() + interval '24 hours')
    ON CONFLICT (conversation_id, user_id)
    DO UPDATE SET muted_until = now() + interval '24 hours';

    RAISE EXCEPTION 'BLOCKED_AUTO_MUTE: Du wurdest wegen wiederholter Sprachverstöße für 24 Stunden stummgeschaltet.';
  END IF;

  RAISE EXCEPTION 'BLOCKED_PROFANITY: Verwarnung % von 2 — Nachricht wurde wegen verbotener Wörter blockiert.', recent_strikes;
END;
$$;
