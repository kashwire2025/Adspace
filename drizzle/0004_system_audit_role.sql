-- Audit events can originate from system processes without a human user role.
-- Convert the production enum-backed snapshot column to text and allow NULL.
ALTER TABLE "audit_logs"
  ALTER COLUMN "actor_role_snapshot" TYPE text
  USING "actor_role_snapshot"::text;
--> statement-breakpoint
ALTER TABLE "audit_logs"
  ALTER COLUMN "actor_role_snapshot" DROP NOT NULL;
