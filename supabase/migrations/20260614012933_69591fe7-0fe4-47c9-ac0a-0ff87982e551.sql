CREATE TABLE public.auth_otp_aliases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_email text NOT NULL,
  action_type text NOT NULL,
  alias_token text NOT NULL CHECK (alias_token ~ '^[0-9]{6}$'),
  provider_token text NOT NULL,
  consumed_at timestamp with time zone,
  expires_at timestamp with time zone NOT NULL DEFAULT (now() + interval '15 minutes'),
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT ALL ON public.auth_otp_aliases TO service_role;

ALTER TABLE public.auth_otp_aliases ENABLE ROW LEVEL SECURITY;

CREATE INDEX auth_otp_aliases_lookup_idx
ON public.auth_otp_aliases (lower(recipient_email), alias_token, created_at DESC)
WHERE consumed_at IS NULL;

CREATE INDEX auth_otp_aliases_expires_idx
ON public.auth_otp_aliases (expires_at);