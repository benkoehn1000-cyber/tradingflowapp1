ALTER TABLE public.push_subscriptions
  ADD COLUMN IF NOT EXISTS news_calendar_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS news_feed_enabled boolean NOT NULL DEFAULT true;