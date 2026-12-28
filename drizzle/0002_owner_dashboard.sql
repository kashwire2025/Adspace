ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS is_public_share_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS refund_disbursed_at timestamptz,
  ADD COLUMN IF NOT EXISTS gateway_refund_ref text;
