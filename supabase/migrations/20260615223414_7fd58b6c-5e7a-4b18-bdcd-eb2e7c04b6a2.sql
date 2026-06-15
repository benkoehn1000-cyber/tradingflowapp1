
ALTER TABLE public.push_subscriptions
  ADD COLUMN IF NOT EXISTS language text NOT NULL DEFAULT 'en',
  ADD COLUMN IF NOT EXISTS news_alerts_enabled boolean NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS public.news_event_push_log (
  endpoint text NOT NULL,
  event_id text NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (endpoint, event_id)
);

GRANT SELECT ON public.news_event_push_log TO authenticated;
GRANT ALL ON public.news_event_push_log TO service_role;

ALTER TABLE public.news_event_push_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "news_event_push_log_no_client_access"
  ON public.news_event_push_log FOR SELECT
  TO authenticated
  USING (false);

-- Auto-clean log entries older than 7 days on each insert (best effort).
CREATE INDEX IF NOT EXISTS news_event_push_log_sent_at_idx
  ON public.news_event_push_log (sent_at);
