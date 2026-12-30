CREATE TYPE public.hosted_ad_status AS ENUM ('pending_payment','screening','pending_review','published','rejected','suspended','expired');
--> statement-breakpoint
CREATE TABLE public.hosted_ads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  advertiser_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  title text NOT NULL,
  description text NOT NULL,
  destination_url text NOT NULL,
  creative_url text NOT NULL,
  categories jsonb NOT NULL,
  duration_days integer NOT NULL CHECK (duration_days IN (14,30)),
  price_cents integer NOT NULL CHECK (price_cents > 0),
  currency char(3) NOT NULL DEFAULT 'USD',
  status public.hosted_ad_status NOT NULL DEFAULT 'pending_payment',
  moderation_reason text,
  paid_at timestamptz,
  published_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX idx_hosted_ads_public ON public.hosted_ads(status, expires_at, published_at);
--> statement-breakpoint
CREATE INDEX idx_hosted_ads_advertiser ON public.hosted_ads(advertiser_id, created_at DESC);
--> statement-breakpoint
CREATE TABLE public.hosted_ad_payment_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hosted_ad_id uuid NOT NULL REFERENCES public.hosted_ads(id) ON DELETE RESTRICT,
  provider text NOT NULL DEFAULT 'paystack',
  provider_ref text NOT NULL,
  idempotency_key text NOT NULL,
  method text NOT NULL,
  currency char(3) NOT NULL,
  amount_minor integer NOT NULL CHECK (amount_minor > 0),
  gateway_fee_minor integer NOT NULL CHECK (gateway_fee_minor >= 0),
  status text NOT NULL DEFAULT 'initializing',
  checkout_url text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX hosted_ad_payment_provider_ref_key ON public.hosted_ad_payment_attempts(provider_ref);
--> statement-breakpoint
CREATE UNIQUE INDEX hosted_ad_payment_idempotency_key_key ON public.hosted_ad_payment_attempts(idempotency_key);
--> statement-breakpoint
CREATE INDEX idx_hosted_ad_payment_ad ON public.hosted_ad_payment_attempts(hosted_ad_id, created_at DESC);
--> statement-breakpoint
CREATE TABLE public.hosted_ad_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hosted_ad_id uuid NOT NULL REFERENCES public.hosted_ads(id) ON DELETE CASCADE,
  reason text NOT NULL,
  details text,
  reporter_email text,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX idx_hosted_ad_reports_status ON public.hosted_ad_reports(status, created_at DESC);
