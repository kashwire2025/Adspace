ALTER TABLE public.users ADD COLUMN country text;
--> statement-breakpoint
ALTER TABLE public.users ADD CONSTRAINT users_country_length_check CHECK (country IS NULL OR length(btrim(country)) BETWEEN 2 AND 80);
