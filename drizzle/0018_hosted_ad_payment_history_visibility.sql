ALTER TABLE "hosted_ad_payment_attempts" ADD COLUMN "hidden_from_advertiser" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "payment_attempts" ADD COLUMN "hidden_from_advertiser" boolean DEFAULT false NOT NULL;
