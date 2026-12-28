-- ONE-TIME BASELINE STAMP FOR THE EXISTING NEON DATABASE.
-- This script does not alter application tables or data. It records the
-- existing core schema as migration 0000 so Drizzle will run only 0001-0005.
-- Run only after reviewing the live schema, taking a Neon restore point, and
-- receiving explicit approval for the production database operation.

DO $$
BEGIN
  IF to_regclass('public.users') IS NULL
     OR to_regclass('public.orders') IS NULL
     OR to_regclass('public.payments') IS NULL
     OR to_regclass('public.platform_configs') IS NULL
     OR to_regclass('public.staff_assignments') IS NULL
     OR to_regclass('public.audit_logs') IS NULL THEN
    RAISE EXCEPTION 'Refusing to baseline: one or more core Adspace tables are missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'allowed_task'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'order_status'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'user_role'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'user_status'
  ) THEN
    RAISE EXCEPTION 'Refusing to baseline: one or more core Adspace enum types are missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'status'
  ) OR NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'audit_logs' AND column_name = 'actor_role_snapshot'
  ) THEN
    RAISE EXCEPTION 'Refusing to baseline: core schema columns are missing';
  END IF;
END
$$;
--> statement-breakpoint
CREATE SCHEMA IF NOT EXISTS "drizzle";
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "drizzle"."__drizzle_migrations" (
  "id" serial PRIMARY KEY,
  "hash" text NOT NULL,
  "created_at" bigint
);
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "drizzle"."__drizzle_migrations") THEN
    RAISE EXCEPTION 'Refusing to baseline: Drizzle migration ledger already contains rows';
  END IF;
END
$$;
--> statement-breakpoint
INSERT INTO "drizzle"."__drizzle_migrations" ("hash", "created_at")
VALUES (
  'f6d90763c022aec889dd647574d1cd6995a1407f5ead5e45938af2b993f4a2ca',
  1798453175327
);
