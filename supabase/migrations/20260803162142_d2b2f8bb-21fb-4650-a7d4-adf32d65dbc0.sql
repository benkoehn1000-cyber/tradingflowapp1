ALTER TABLE public.influencers ADD COLUMN IF NOT EXISTS commission_percent numeric NOT NULL DEFAULT 10;

CREATE OR REPLACE FUNCTION public.apply_creator_code(_code text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  found text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT code INTO found FROM public.influencers WHERE upper(code) = upper(btrim(_code)) LIMIT 1;
  IF found IS NULL THEN RETURN false; END IF;
  UPDATE public.profiles SET referral_code = found WHERE id = auth.uid();
  UPDATE public.purchases SET influencer_code = found
    WHERE user_id = auth.uid() AND influencer_code IS NULL;
  RETURN true;
END; $$;

CREATE OR REPLACE FUNCTION public.creator_code_valid(_code text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.influencers WHERE upper(code) = upper(btrim(_code)))
$$;

GRANT EXECUTE ON FUNCTION public.apply_creator_code(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.creator_code_valid(text) TO authenticated;