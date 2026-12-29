# Database security model

## Application role

The application must connect as `adspace_app`, never as `neondb_owner`. Provision this role through the Neon role API with:

- Access: `read_write` (not the default `admin` role)
- Database: `neondb`
- Schema: `public` only
- Login enabled with a Neon-generated password
- No superuser, role-creation, database-creation, or `BYPASSRLS` capability

Run `scripts/grant-app-role.sql` as the database owner after provisioning the role. The script grants application CRUD access, denies schema creation, table truncation, trigger creation and references, and keeps `audit_logs` append-only. It also sets default privileges for future tables and sequences created by `neondb_owner`.

Keep the owner connection separate and use it only for controlled migrations and administration. Store the app-role connection string in the server-side `DATABASE_URL` secret; never commit it or expose it to browser code.

## Row-level security decision

Do **not** enable RLS on application tables until request identity is propagated to each database transaction. The current regular data client uses Drizzle's Neon HTTP driver, which executes stateless HTTP queries. A session-level `SET` or transaction-local `set_config(..., true)` in one request is not guaranteed to apply to a later HTTP query. The separate Pool-backed transaction client is currently used for webhook atomicity, not as the universal data-access boundary.

Enabling RLS now with user-scoped policies would block legitimate application queries; adding permissive `USING (true)` policies would provide no row isolation. Neither is acceptable.

Current safe boundary:
- The database is accessed only by server-side route handlers and server components; browser clients never receive a database credential.
- The application verifies its signed session and performs ownership/staff/owner authorization in server-side query paths.
- `adspace_app` is a non-owner, non-superuser role with `NOBYPASSRLS`, schema-scoped grants, no DDL privileges, and append-only audit-log access.
- RLS remains explicitly disabled until transaction-scoped identity is implemented; this is a deliberate compatibility gate, not an assumption that RLS is already protecting rows.

## RLS rollout prerequisite

Before enabling RLS:
1. Route authenticated data access through a transaction-aware database helper.
2. Begin each transaction and set `app.user_id` and `app.user_role` using `set_config(..., true)` from the verified server session only.
3. Ensure all reads and writes for that request use the same transaction handle; never accept these settings from request body, query parameters, or client headers.
4. Add deny-by-default policies for `users`, `orders`, `payments`, `payment_attempts`, `staff_assignments`, `email_verification_tokens`, and `campaign_metrics_daily`. Add explicit owner/staff policy branches and keep webhook/system actions on a separately constrained server-side path.
5. Test user A cannot read or mutate user B's rows, staff can access only assigned work, owner permissions are explicit, and missing identity context returns no rows.
6. Only then enable and force RLS, and verify the application with the restricted role.

The role's `NOBYPASSRLS` setting ensures these policies will apply once safely introduced. Do not enable RLS manually as a standalone toggle before the application transaction context is ready.
