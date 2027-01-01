ALTER TABLE public.users ADD COLUMN country char(2);
--> statement-breakpoint
ALTER TABLE public.users ADD CONSTRAINT users_country_code_check CHECK (country IS NULL OR country ~ '^[A-Z]{2};
);
