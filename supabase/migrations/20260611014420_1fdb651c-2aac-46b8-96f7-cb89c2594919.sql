CREATE TABLE IF NOT EXISTS public.news_cache (
  key text PRIMARY KEY,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.news_cache TO anon;
GRANT SELECT ON public.news_cache TO authenticated;
GRANT ALL ON public.news_cache TO service_role;

ALTER TABLE public.news_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "news_cache readable by everyone"
  ON public.news_cache FOR SELECT
  USING (true);

ALTER TABLE public.news_cache REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.news_cache;

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;