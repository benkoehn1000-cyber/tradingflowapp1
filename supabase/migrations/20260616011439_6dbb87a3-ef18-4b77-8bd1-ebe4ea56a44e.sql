-- Enable RLS on realtime.messages and restrict channel subscriptions to authenticated users
-- scoped to topics they are entitled to. We block anonymous access entirely and require
-- explicit authorization for each topic family used by this app.

ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;

-- Authenticated users may subscribe to:
--   * public broadcast topics prefixed 'public:'
--   * postgres_changes (table-level realtime; RLS on the source table still applies)
--   * conversation topics 'conversation:<uuid>' only if they are a member
--   * their own user topic 'user:<their uid>'
CREATE POLICY "realtime_authenticated_read"
ON realtime.messages
FOR SELECT
TO authenticated
USING (
  (realtime.topic() LIKE 'public:%')
  OR (extension = 'postgres_changes')
  OR (
    realtime.topic() LIKE 'conversation:%'
    AND public.is_conv_member(
      NULLIF(split_part(realtime.topic(), ':', 2), '')::uuid,
      auth.uid()
    )
  )
  OR (
    realtime.topic() = 'user:' || auth.uid()::text
  )
);

-- Allow authenticated clients to send broadcasts/presence on the same topics they can read.
CREATE POLICY "realtime_authenticated_write"
ON realtime.messages
FOR INSERT
TO authenticated
WITH CHECK (
  (realtime.topic() LIKE 'public:%')
  OR (
    realtime.topic() LIKE 'conversation:%'
    AND public.is_conv_member(
      NULLIF(split_part(realtime.topic(), ':', 2), '')::uuid,
      auth.uid()
    )
  )
  OR (
    realtime.topic() = 'user:' || auth.uid()::text
  )
);