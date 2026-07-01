
CREATE TABLE public.trade_notes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  trade_id UUID NOT NULL REFERENCES public.trades(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
CREATE INDEX trade_notes_trade_id_idx ON public.trade_notes(trade_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.trade_notes TO authenticated;
GRANT ALL ON public.trade_notes TO service_role;
ALTER TABLE public.trade_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own trade notes" ON public.trade_notes FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
