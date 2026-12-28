-- Reconcile the empty-database baseline with the application schema and
-- make this migration safe to run after the existing production schema has
-- been baselined. Currency conversion is preceded by a data validation check.

DROP TYPE IF EXISTS "public"."allowed_task";
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "campaign_metrics_daily" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "order_id" uuid NOT NULL,
  "metric_date" date NOT NULL,
  "impressions" bigint DEFAULT 0 NOT NULL,
  "reach" bigint DEFAULT 0 NOT NULL,
  "clicks" bigint DEFAULT 0 NOT NULL,
  "country_breakdown" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "region_breakdown" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "email_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "event_key" text NOT NULL,
  "event_type" text NOT NULL,
  "recipient_email" text NOT NULL,
  "status" text DEFAULT 'sent' NOT NULL,
  "provider_message_id" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "campaign_metrics_daily" DROP CONSTRAINT IF EXISTS "campaign_metrics_daily_order_id_fkey";
--> statement-breakpoint
ALTER TABLE "campaign_metrics_daily" DROP CONSTRAINT IF EXISTS "campaign_metrics_daily_order_id_orders_id_fk";
--> statement-breakpoint
ALTER TABLE "campaign_metrics_daily"
  ADD CONSTRAINT "campaign_metrics_daily_order_id_orders_id_fk"
  FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id")
  ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "email_verification_tokens" DROP CONSTRAINT IF EXISTS "email_verification_tokens_user_id_fkey";
--> statement-breakpoint
ALTER TABLE "email_verification_tokens" DROP CONSTRAINT IF EXISTS "email_verification_tokens_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "email_verification_tokens"
  ADD CONSTRAINT "email_verification_tokens_user_id_users_id_fk"
  FOREIGN KEY ("user_id") REFERENCES "public"."users"("id")
  ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "orders"
  ADD COLUMN IF NOT EXISTS "public_slug" text,
  ADD COLUMN IF NOT EXISTS "public_share_updated_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "rejection_reason" text,
  ADD COLUMN IF NOT EXISTS "rejected_platform" text,
  ADD COLUMN IF NOT EXISTS "rejected_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "targeting_json" SET DEFAULT '{}'::jsonb;
--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "creative_url" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "fx_buffer_cents" SET DEFAULT 0;
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.orders WHERE char_length(btrim(currency)) <> 3)
     OR EXISTS (SELECT 1 FROM public.payments WHERE char_length(btrim(currency)) <> 3) THEN
    RAISE EXCEPTION 'Cannot convert currency columns to char(3): found values that are not three characters';
  END IF;
END
$$;
--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "currency" TYPE char(3) USING "currency"::char(3);
--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "currency" DROP DEFAULT;
--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "refunded_cents" DROP DEFAULT;
--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "refunded_cents" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "payments" ALTER COLUMN "currency" TYPE char(3) USING "currency"::char(3);
--> statement-breakpoint
DO $
BEGIN
  IF EXISTS (SELECT 1 FROM public.payments WHERE webhook_verified_at IS NULL) THEN
    RAISE EXCEPTION 'Cannot require webhook_verified_at: existing payment rows lack a verified timestamp; reconcile them explicitly before migration';
  END IF;
END
$;
--> statement-breakpoint
ALTER TABLE "payments" ALTER COLUMN "webhook_verified_at" SET DEFAULT now();
--> statement-breakpoint
ALTER TABLE "payments" ALTER COLUMN "webhook_verified_at" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "platform_configs" ALTER COLUMN "updated_by" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "payments" DROP CONSTRAINT IF EXISTS "payments_gateway_ref_unique";
--> statement-breakpoint
ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_email_unique";
--> statement-breakpoint
ALTER TABLE "email_verification_tokens" DROP CONSTRAINT IF EXISTS "email_verification_tokens_token_hash_unique";
--> statement-breakpoint
ALTER TABLE "orders" DROP CONSTRAINT IF EXISTS "orders_non_negative_amounts_check";
--> statement-breakpoint
ALTER TABLE "payments" DROP CONSTRAINT IF EXISTS "payments_non_negative_amount_check";
--> statement-breakpoint
DROP INDEX IF EXISTS "audit_logs_actor_id_idx";
--> statement-breakpoint
DROP INDEX IF EXISTS "audit_logs_target_idx";
--> statement-breakpoint
DROP INDEX IF EXISTS "audit_logs_created_at_idx";
--> statement-breakpoint
DROP INDEX IF EXISTS "orders_user_id_idx";
--> statement-breakpoint
DROP INDEX IF EXISTS "orders_status_idx";
--> statement-breakpoint
DROP INDEX IF EXISTS "orders_platform_key_idx";
--> statement-breakpoint
DROP INDEX IF EXISTS "orders_assigned_staff_id_idx";
--> statement-breakpoint
DROP INDEX IF EXISTS "orders_created_at_idx";
--> statement-breakpoint
DROP INDEX IF EXISTS "payments_order_id_idx";
--> statement-breakpoint
DROP INDEX IF EXISTS "staff_assignments_user_id_idx";
--> statement-breakpoint
DROP INDEX IF EXISTS "staff_assignments_assigned_by_owner_id_idx";
--> statement-breakpoint
DROP INDEX IF EXISTS "users_created_at_idx";
--> statement-breakpoint
ALTER TABLE "platform_configs" DROP CONSTRAINT IF EXISTS "platform_configs_updated_by_users_id_fk";
--> statement-breakpoint
ALTER TABLE "platform_configs" DROP CONSTRAINT IF EXISTS "platform_configs_updated_by_fkey";
--> statement-breakpoint
ALTER TABLE "platform_configs"
  ADD CONSTRAINT "platform_configs_updated_by_users_id_fk"
  FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id")
  ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uq_order_metric_date"
  ON "campaign_metrics_daily" USING btree ("order_id","metric_date");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_campaign_metrics_daily_date"
  ON "campaign_metrics_daily" USING btree ("metric_date" DESC NULLS LAST);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "email_events_event_key_key"
  ON "email_events" USING btree ("event_key");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_email_events_created_at"
  ON "email_events" USING btree ("created_at" DESC NULLS LAST);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_audit_logs_created"
  ON "audit_logs" USING btree ("created_at" DESC NULLS LAST);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_orders_user_created"
  ON "orders" USING btree ("user_id","created_at" DESC NULLS LAST);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_orders_status_created"
  ON "orders" USING btree ("status","created_at" DESC NULLS LAST);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_orders_platform_status"
  ON "orders" USING btree ("platform_key","status");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uq_orders_public_slug"
  ON "orders" USING btree ("public_slug")
  WHERE "public_slug" IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "payments_gateway_ref_key"
  ON "payments" USING btree ("gateway_ref");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_payments_order_id"
  ON "payments" USING btree ("order_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uq_staff_assignment_user"
  ON "staff_assignments" USING btree ("user_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "users_email_key"
  ON "users" USING btree ("email");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "email_verification_tokens_token_hash_key"
  ON "email_verification_tokens" USING btree ("token_hash");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_email_verification_tokens_expires_at"
  ON "email_verification_tokens" USING btree ("expires_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_email_verification_tokens_user_id"
  ON "email_verification_tokens" USING btree ("user_id");
--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_ad_spend_cents_check' AND conrelid = 'public.orders'::regclass) THEN
    ALTER TABLE public.orders ADD CONSTRAINT orders_ad_spend_cents_check CHECK (ad_spend_cents > 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_commission_cents_check' AND conrelid = 'public.orders'::regclass) THEN
    ALTER TABLE public.orders ADD CONSTRAINT orders_commission_cents_check CHECK (commission_cents >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_gateway_fee_cents_check' AND conrelid = 'public.orders'::regclass) THEN
    ALTER TABLE public.orders ADD CONSTRAINT orders_gateway_fee_cents_check CHECK (gateway_fee_cents >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_fx_buffer_cents_check' AND conrelid = 'public.orders'::regclass) THEN
    ALTER TABLE public.orders ADD CONSTRAINT orders_fx_buffer_cents_check CHECK (fx_buffer_cents >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_total_charged_cents_check' AND conrelid = 'public.orders'::regclass) THEN
    ALTER TABLE public.orders ADD CONSTRAINT orders_total_charged_cents_check CHECK (total_charged_cents > 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_final_spent_cents_check' AND conrelid = 'public.orders'::regclass) THEN
    ALTER TABLE public.orders ADD CONSTRAINT orders_final_spent_cents_check CHECK (final_spent_cents IS NULL OR final_spent_cents >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_refunded_cents_check' AND conrelid = 'public.orders'::regclass) THEN
    ALTER TABLE public.orders ADD CONSTRAINT orders_refunded_cents_check CHECK (refunded_cents IS NULL OR refunded_cents >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_total_matches_parts' AND conrelid = 'public.orders'::regclass) THEN
    ALTER TABLE public.orders ADD CONSTRAINT chk_total_matches_parts CHECK (total_charged_cents = ad_spend_cents + commission_cents + gateway_fee_cents + fx_buffer_cents);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_amount_paid_cents_check' AND conrelid = 'public.payments'::regclass) THEN
    ALTER TABLE public.payments ADD CONSTRAINT payments_amount_paid_cents_check CHECK (amount_paid_cents > 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_token_version_check' AND conrelid = 'public.users'::regclass) THEN
    ALTER TABLE public.users ADD CONSTRAINT users_token_version_check CHECK (token_version >= 1);
  END IF;
END
$$;
