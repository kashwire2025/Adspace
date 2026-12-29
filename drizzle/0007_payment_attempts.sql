-- Store immutable checkout quotes separately from historical payment records.
CREATE TABLE IF NOT EXISTS public.payment_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL,
  provider text NOT NULL DEFAULT 'paystack',
  method text NOT NULL,
  provider_ref text NOT NULL,
  idempotency_key text NOT NULL,
  currency char(3) NOT NULL,
  amount_minor integer NOT NULL,
  service_amount_minor integer NOT NULL,
  gateway_fee_minor integer NOT NULL,
  fx_rate text,
  fx_rate_source text,
  fx_quoted_at timestamptz,
  status text NOT NULL DEFAULT 'initialized',
  checkout_url text NOT NULL,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payment_attempts_order_id_orders_id_fk
    FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE RESTRICT,
  CONSTRAINT payment_attempts_amount_minor_check CHECK (amount_minor > 0),
  CONSTRAINT payment_attempts_service_amount_check CHECK (service_amount_minor >= 0),
  CONSTRAINT payment_attempts_gateway_fee_check CHECK (gateway_fee_minor >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS payment_attempts_provider_ref_key
  ON public.payment_attempts(provider_ref);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS payment_attempts_idempotency_key_key
  ON public.payment_attempts(idempotency_key);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_payment_attempts_order_created
  ON public.payment_attempts(order_id, created_at DESC);
