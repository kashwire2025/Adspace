CREATE UNIQUE INDEX payment_attempts_one_active_per_order_idx ON public.payment_attempts (order_id) WHERE status IN ('initializing', 'initialized');
--> statement-breakpoint
CREATE UNIQUE INDEX hosted_ad_payment_attempts_one_active_per_ad_idx ON public.hosted_ad_payment_attempts (hosted_ad_id) WHERE status IN ('initializing', 'initialized');
