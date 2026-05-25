
ALTER TABLE public.trades
  ADD COLUMN IF NOT EXISTS notes_audio_url text,
  ADD COLUMN IF NOT EXISTS emotion_audio_url text;

INSERT INTO storage.buckets (id, name, public)
VALUES ('trade-audio', 'trade-audio', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "trade-audio read" ON storage.objects;
DROP POLICY IF EXISTS "trade-audio insert own" ON storage.objects;
DROP POLICY IF EXISTS "trade-audio update own" ON storage.objects;
DROP POLICY IF EXISTS "trade-audio delete own" ON storage.objects;

CREATE POLICY "trade-audio read" ON storage.objects
  FOR SELECT USING (bucket_id = 'trade-audio');

CREATE POLICY "trade-audio insert own" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'trade-audio' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "trade-audio update own" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'trade-audio' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "trade-audio delete own" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'trade-audio' AND (storage.foldername(name))[1] = auth.uid()::text);
