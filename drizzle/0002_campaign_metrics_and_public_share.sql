ALTER TABLE "orders"
  ADD COLUMN "public_slug" text UNIQUE,
  ADD COLUMN "is_public_share_enabled" boolean NOT NULL DEFAULT false,
  ADD COLUMN "live_started_at" timestamptz,
  ADD COLUMN "campaign_ends_at" timestamptz;

CREATE INDEX "orders_public_slug_idx" ON "orders" ("public_slug") WHERE "is_public_share_enabled" = true;

CREATE TABLE "campaign_metrics_daily" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "order_id" uuid NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
  "metric_date" date NOT NULL,
  "reach" integer NOT NULL DEFAULT 0,
  "impressions" integer NOT NULL DEFAULT 0,
  "clicks_visitors" integer NOT NULL DEFAULT 0,
  "country_breakdown" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "region_breakdown" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "synced_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "campaign_metrics_daily_order_date_unique" UNIQUE ("order_id", "metric_date"),
  CONSTRAINT "campaign_metrics_daily_non_negative_check" CHECK (reach >= 0 AND impressions >= 0 AND clicks_visitors >= 0)
);

CREATE INDEX "campaign_metrics_daily_order_date_idx" ON "campaign_metrics_daily" ("order_id", "metric_date" DESC);
