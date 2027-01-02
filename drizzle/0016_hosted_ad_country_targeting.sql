ALTER TABLE "hosted_ads" ADD COLUMN "target_countries" jsonb DEFAULT '["*"]'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "hosted_ads" ADD CONSTRAINT "hosted_ads_target_countries_check" CHECK (jsonb_typeof(target_countries) = 'array' AND jsonb_array_length(target_countries) BETWEEN 1 AND 250);
