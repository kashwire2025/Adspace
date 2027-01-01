ALTER TABLE public.hosted_ads DROP CONSTRAINT IF EXISTS hosted_ads_duration_check;
ALTER TABLE public.hosted_ads DROP CONSTRAINT IF EXISTS hosted_ads_duration_days_check;
--> statement-breakpoint
ALTER TABLE public.hosted_ads ADD CONSTRAINT hosted_ads_duration_days_check CHECK (duration_days BETWEEN 1 AND 365);
--> statement-breakpoint
ALTER TABLE public.hosted_ads ADD COLUMN public_contact_email text;
--> statement-breakpoint
ALTER TABLE public.hosted_ads ADD COLUMN show_public_contact_email boolean NOT NULL DEFAULT false;
--> statement-breakpoint
ALTER TABLE public.hosted_ads ADD CONSTRAINT hosted_ads_public_contact_email_check CHECK (show_public_contact_email = false OR public_contact_email IS NOT NULL);
