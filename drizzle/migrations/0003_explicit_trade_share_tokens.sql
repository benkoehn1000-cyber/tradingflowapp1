CREATE TABLE public.trade_shares (
 trade_id uuid PRIMARY KEY REFERENCES public.trades(id) ON DELETE CASCADE,
 user_id uuid NOT NULL,
 token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.trade_shares TO authenticated;
GRANT ALL ON public.trade_shares TO service_role;
ALTER TABLE public.trade_shares ENABLE ROW LEVEL SECURITY;
CREATE POLICY trade_shares_read_own ON public.trade_shares FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE FUNCTION public.create_trade_share(_trade_id uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE owner_id uuid; share_token uuid;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 SELECT user_id INTO owner_id FROM public.trades WHERE id = _trade_id AND user_id = auth.uid() FOR UPDATE;
 IF owner_id IS NULL THEN RAISE EXCEPTION 'Trade not found'; END IF;
 INSERT INTO public.trade_shares (trade_id, user_id) VALUES (_trade_id, auth.uid()) ON CONFLICT (trade_id) DO NOTHING;
 SELECT token INTO share_token FROM public.trade_shares WHERE trade_id = _trade_id AND user_id = auth.uid();
 RETURN share_token;
END;
$$;
REVOKE ALL ON FUNCTION public.create_trade_share(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_trade_share(uuid) TO authenticated;

CREATE FUNCTION public.get_shared_trade(_token uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
 SELECT jsonb_build_object(
 'id', s.token, 'asset', t.asset, 'direction', t.direction, 'pnl', t.pnl, 'rr', t.rr,
 'strategy', t.strategy, 'entry', t.entry, 'stop_loss', t.stop_loss,
 'take_profit', coalesce(t.take_profits[1], t.take_profit), 'traded_at', t.traded_at,
 'image_url', t.image_url, 'shared_by', coalesce(nullif(p.username, ''), p.display_name),
 'currency', a.currency, 'outcome', t.outcome)
 FROM public.trade_shares s JOIN public.trades t ON t.id = s.trade_id AND t.user_id = s.user_id
 LEFT JOIN public.accounts a ON a.id = t.account_id AND a.user_id = t.user_id
 LEFT JOIN public.profiles p ON p.id = t.user_id
 WHERE s.token = _token;
$$;
REVOKE ALL ON FUNCTION public.get_shared_trade(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_shared_trade(uuid) TO anon, authenticated, service_role;