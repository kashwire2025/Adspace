ALTER TABLE public.payment_attempts ADD COLUMN IF NOT EXISTS transfer_details jsonb;
