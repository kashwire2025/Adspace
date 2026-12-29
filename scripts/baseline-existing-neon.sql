-- ONE-TIME, NON-DESTRUCTIVE BASELINE STAMP FOR THE EXISTING PRODUCTION SCHEMA.
-- This script changes only Drizzle's migration ledger. It does not create,
-- alter, truncate, or delete application tables, indexes, functions, or data.
--
-- The fingerprint below was computed from the actual production branch on
-- 2026-12-29 and covers every public column/default, constraint, index, enum,
-- table owner/RLS flag, trigger, and application-defined public function.
-- If production schema has drifted since that inspection, this script fails
-- closed. Re-inspect and deliberately update the fingerprint; do not bypass it.
--
-- Run on production only after an independently verified restore point and
-- explicit approval. Validate this script and migrations 0001-0009 on a fresh
-- isolated Neon branch first.

BEGIN;
--> statement-breakpoint
DO $baseline$
DECLARE
  actual_fingerprint text;
  actual_tables text[];
  actual_order_status text[];
  actor_role_type text;
  actor_role_nullable text;
  legacy_total_check text;
BEGIN
  SELECT array_agg(c.relname ORDER BY c.relname)
    INTO actual_tables
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind = 'r';

  IF actual_tables IS DISTINCT FROM ARRAY[
    'audit_logs',
    'campaign_metrics_daily',
    'email_events',
    'email_verification_tokens',
    'orders',
    'payments',
    'platform_configs',
    'staff_assignments',
    'users'
  ]::text[] THEN
    RAISE EXCEPTION 'Refusing to baseline: public table set differs from inspected production schema: %', actual_tables;
  END IF;

  WITH parts AS (
    SELECT
      (SELECT coalesce(jsonb_agg(jsonb_build_array(table_name,column_name,ordinal_position,data_type,udt_name,is_nullable,column_default,character_maximum_length) ORDER BY table_name,ordinal_position),'[]'::jsonb)::text
       FROM information_schema.columns WHERE table_schema='public') AS columns_json,
      (SELECT coalesce(jsonb_agg(jsonb_build_array(conrelid::regclass::text,conname,contype,pg_get_constraintdef(oid)) ORDER BY conrelid::regclass::text,conname),'[]'::jsonb)::text
       FROM pg_constraint WHERE connamespace='public'::regnamespace) AS constraints_json,
      (SELECT coalesce(jsonb_agg(jsonb_build_array(tablename,indexname,indexdef) ORDER BY tablename,indexname),'[]'::jsonb)::text
       FROM pg_indexes WHERE schemaname='public') AS indexes_json,
      (SELECT coalesce(jsonb_agg(jsonb_build_array(t.typname,e.enumlabel,e.enumsortorder) ORDER BY t.typname,e.enumsortorder),'[]'::jsonb)::text
       FROM pg_type t JOIN pg_enum e ON e.enumtypid=t.oid JOIN pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname='public') AS enums_json,
      (SELECT coalesce(jsonb_agg(jsonb_build_array(c.relname,c.relrowsecurity,c.relforcerowsecurity,pg_get_userbyid(c.relowner)) ORDER BY c.relname),'[]'::jsonb)::text
       FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r') AS tables_json,
      (SELECT coalesce(jsonb_agg(jsonb_build_array(event_object_table,trigger_name,event_manipulation,action_timing,action_statement) ORDER BY event_object_table,trigger_name,event_manipulation),'[]'::jsonb)::text
       FROM information_schema.triggers WHERE trigger_schema='public') AS triggers_json,
      (SELECT coalesce(jsonb_agg(jsonb_build_array(n.nspname,p.proname,pg_get_function_identity_arguments(p.oid),pg_get_functiondef(p.oid)) ORDER BY p.proname,pg_get_function_identity_arguments(p.oid)),'[]'::jsonb)::text
       FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
       WHERE n.nspname='public' AND p.proname NOT IN (
         'armor','crypt','dearmor','decrypt','decrypt_iv','digest','encrypt','encrypt_iv',
         'fips_mode','gen_random_bytes','gen_random_uuid','gen_salt','hmac','pgp_armor_headers',
         'pgp_key_id','pgp_pub_decrypt','pgp_pub_decrypt_bytea','pgp_pub_encrypt',
         'pgp_pub_encrypt_bytea','pgp_sym_decrypt','pgp_sym_decrypt_bytea',
         'pgp_sym_encrypt','pgp_sym_encrypt_bytea'
       )) AS functions_json
  )
  SELECT md5(columns_json||constraints_json||indexes_json||enums_json||tables_json||triggers_json||functions_json)
    INTO actual_fingerprint
  FROM parts;

  IF actual_fingerprint <> 'ad2aded0be8b788353b50490f154f163' THEN
    RAISE EXCEPTION 'Refusing to baseline: production schema fingerprint mismatch (actual %)', actual_fingerprint;
  END IF;

  SELECT array_agg(e.enumlabel ORDER BY e.enumsortorder)
    INTO actual_order_status
  FROM pg_type t
  JOIN pg_enum e ON e.enumtypid=t.oid
  JOIN pg_namespace n ON n.oid=t.typnamespace
  WHERE n.nspname='public' AND t.typname='order_status';

  IF actual_order_status IS DISTINCT FROM ARRAY[
    'pending_payment','paid','in_review','live','rejected',
    'paused_pending_settlement','refunded','partially_refunded'
  ]::text[] THEN
    RAISE EXCEPTION 'Refusing to baseline: unexpected order_status enum values: %', actual_order_status;
  END IF;

  SELECT udt_name, is_nullable
    INTO actor_role_type, actor_role_nullable
  FROM information_schema.columns
  WHERE table_schema='public'
    AND table_name='audit_logs'
    AND column_name='actor_role_snapshot';

  IF actor_role_type <> 'user_role' OR actor_role_nullable <> 'YES' THEN
    RAISE EXCEPTION 'Refusing to baseline: audit_logs.actor_role_snapshot does not match the inspected production type/nullability';
  END IF;

  SELECT pg_get_constraintdef(oid)
    INTO legacy_total_check
  FROM pg_constraint
  WHERE conrelid='public.orders'::regclass
    AND conname='chk_total_matches_parts'
    AND contype='c';

  IF legacy_total_check IS NULL
     OR position('ad_spend_cents' IN legacy_total_check)=0
     OR position('commission_cents' IN legacy_total_check)=0 THEN
    RAISE EXCEPTION 'Refusing to baseline: expected historical order-total constraint is missing or changed';
  END IF;

  IF to_regclass('public.payment_attempts') IS NOT NULL THEN
    RAISE EXCEPTION 'Refusing to baseline: payment_attempts already exists; migration state needs manual reconciliation';
  END IF;

  IF to_regclass('drizzle.__drizzle_migrations') IS NOT NULL
     OR to_regclass('public.__drizzle_migrations') IS NOT NULL THEN
    RAISE EXCEPTION 'Refusing to baseline: a migration ledger already exists';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relkind='r' AND c.relrowsecurity
  ) OR EXISTS (
    SELECT 1 FROM pg_policy p
    JOIN pg_class c ON c.oid=p.polrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public'
  ) THEN
    RAISE EXCEPTION 'Refusing to baseline: RLS state differs from the inspected production schema';
  END IF;
END
$baseline$;
--> statement-breakpoint
CREATE SCHEMA "drizzle";
--> statement-breakpoint
CREATE TABLE "drizzle"."__drizzle_migrations" (
  "id" serial PRIMARY KEY,
  "hash" text NOT NULL,
  "created_at" bigint
);
--> statement-breakpoint
INSERT INTO "drizzle"."__drizzle_migrations" ("hash", "created_at")
VALUES (
  '3ceef910dbdcf33052321bd6dd3f7d49e224f82e8241e186b8f306e65a66e061',
  1798453175327
);
--> statement-breakpoint
COMMIT;
