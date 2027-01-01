-- Preserve historical order totals while allowing new orders to charge only
-- Adspace's fees. Advertising budgets are paid directly to ad platforms.
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS chk_total_matches_parts;
--> statement-breakpoint
ALTER TABLE public.orders
  ADD CONSTRAINT chk_total_matches_parts CHECK (
    total_charged_cents = commission_cents + gateway_fee_cents + fx_buffer_cents
    OR total_charged_cents = ad_spend_cents + commission_cents + gateway_fee_cents + fx_buffer_cents
  );
