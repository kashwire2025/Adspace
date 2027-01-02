CREATE TABLE "hosted_ad_analytics_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "hosted_ad_id" uuid NOT NULL,
  "event_type" text NOT NULL,
  "country_code" char(2),
  "referrer_host" text,
  "event_date" date DEFAULT now() NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "hosted_ad_analytics_event_type_check" CHECK (event_type IN ('impression', 'click')),
  CONSTRAINT "hosted_ad_analytics_country_check" CHECK (country_code IS NULL OR country_code ~ '^[A-Z]{2}$')
);
--> statement-breakpoint
ALTER TABLE "hosted_ad_analytics_events" ADD CONSTRAINT "hosted_ad_analytics_events_hosted_ad_id_hosted_ads_id_fk" FOREIGN KEY ("hosted_ad_id") REFERENCES "public"."hosted_ads"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "idx_hosted_ad_analytics_ad_date" ON "hosted_ad_analytics_events" USING btree ("hosted_ad_id","event_date");
--> statement-breakpoint
CREATE INDEX "idx_hosted_ad_analytics_date_country" ON "hosted_ad_analytics_events" USING btree ("event_date","country_code");
