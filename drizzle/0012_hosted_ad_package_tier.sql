ALTER TABLE public.hosted_ads ADD COLUMN package_tier text;
ALTER TABLE public.hosted_ads ADD CONSTRAINT hosted_ads_package_tier_check CHECK (package_tier IS NULL OR package_tier IN ('standard', 'premium'));
