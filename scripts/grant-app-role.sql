-- Apply after provisioning the Neon role "adspace_app" with Neon access=read_write,
-- database=neondb, schemas=[public]. Run as the database owner on the target branch.
-- This script never changes application rows or table definitions.
DO $role_check$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'adspace_app') THEN
    RAISE EXCEPTION 'Create the restricted adspace_app Neon role before applying grants';
  END IF;
END
$role_check$;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO adspace_app;
--> statement-breakpoint
REVOKE CREATE ON SCHEMA public FROM adspace_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO adspace_app;
--> statement-breakpoint
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO adspace_app;
--> statement-breakpoint
REVOKE TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM adspace_app;
--> statement-breakpoint
REVOKE UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.audit_logs FROM adspace_app;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE public.audit_logs TO adspace_app;
--> statement-breakpoint
ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO adspace_app;
--> statement-breakpoint
ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public
  GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO adspace_app;
--> statement-breakpoint
ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public
  REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM adspace_app;
