# Adspace — Stage 1

Pay-per-campaign advertising PWA scaffold built with Next.js (App Router), strict
TypeScript, Tailwind CSS, Drizzle ORM, and Neon PostgreSQL.

Stage 1 includes the database schema, SQL migration, bootstrap seed, auth/session
helpers, PWA manifest/service worker, app shell, and protected login/dashboard/orders
routes with loading skeletons.

## Quick start

Requirements: Node 20.9+ (developed and verified on Node 24).

```bash
cp .env.example .env.local
```

Edit `.env.local`:

- `DATABASE_URL` — Neon PostgreSQL connection string (SSL required).
- `SESSION_SECRET` — generate with `openssl rand -base64 48`; minimum 32 characters.
- `SEED_OWNER_EMAIL`, `SEED_OWNER_NAME`, `SEED_OWNER_PASSWORD` — bootstrap owner
  password must be at least 12 characters.

Then:

```bash
npm install
npm run db:migrate   # apply drizzle/0000_gray_lifeguard.sql to Neon
npm run db:seed      # create/refresh the owner + active platform configs
npm run dev
```

Open `http://localhost:3000`, then sign in with the seeded owner.

No database credentials are committed. `db:migrate` needs a reachable Neon URL;
migration SQL itself is committed and reviewed.

## Commands

```bash
npm run dev          # local dev server
npm run build        # production build (includes typecheck)
npm run start        # serve the production build
npm run typecheck    # tsc --noEmit, strict mode
npm run db:generate  # create a new migration after schema changes (needs DATABASE_URL)
npm run db:migrate   # apply pending migrations
npm run db:seed      # idempotent owner + platform seed
npm run db:studio    # Drizzle Studio
npm run icons        # regenerate PNG icons
```

After changing `src/lib/db/schema.ts`, run `npm run db:generate`, review the new
SQL in `drizzle/`, and commit it. Do not edit applied migrations.

## Folder tree

```text
.
├── .env.example
├── .gitignore
├── drizzle.config.ts
├── drizzle/
│   ├── 0000_gray_lifeguard.sql
│   └── meta/
│       ├── 0000_snapshot.json
│       └── _journal.json
├── next.config.ts
├── package.json
├── package-lock.json
├── postcss.config.mjs
├── tsconfig.json
├── scripts/
│   ├── generate-icons.mjs
│   └── seed.ts
├── public/
│   ├── icon-192.png
│   ├── icon-512.png
│   ├── icon-maskable-512.png
│   ├── icon.svg
│   └── sw.js
├── src/
│   ├── app/
│   │   ├── (app)/
│   │   │   ├── dashboard/
│   │   │   │   ├── loading.tsx
│   │   │   │   └── page.tsx
│   │   │   ├── layout.tsx
│   │   │   └── orders/
│   │   │       ├── loading.tsx
│   │   │       └── page.tsx
│   │   ├── login/
│   │   │   ├── actions.ts
│   │   │   ├── loading.tsx
│   │   │   ├── login-form.tsx
│   │   │   └── page.tsx
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   ├── loading.tsx
│   │   ├── manifest.ts
│   │   ├── not-found.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── app-shell.tsx
│   │   ├── loadings.tsx
│   │   ├── login-loading.tsx
│   │   ├── orders-loading.tsx
│   │   ├── pwa-register.tsx
│   │   ├── public-footer.tsx
│   │   ├── public-header.tsx
│   │   ├── public-shell.tsx
│   │   ├── skeleton.tsx
│   │   └── status-badge.tsx
│   └── lib/
│       ├── actions/auth.ts
│       ├── auth/
│       │   ├── password.ts
│       │   ├── session-token.ts
│       │   └── session.ts
│       ├── db/
│       │   ├── client.ts
│       │   ├── env.ts
│       │   └── schema.ts
│       ├── env.ts
│       ├── labels.ts
│       └── utils.ts
├── middleware.ts
└── tsconfig.json
```

## Data model

PostgreSQL enums: `user_role` (`owner`, `admin`, `staff`, `user`),
`user_status` (`active`, `suspended`, `deleted`), `order_status` (all eight states
from the spec), and `allowed_task` (`review_orders`, `launch_campaigns`,
`settle_refunds`).

| Table | Notes |
| --- | --- |
| `users` | UUID PK, unique email, name, role/status enums, `token_version` default 1, scrypt `password_hash`, timestamps, nullable `deleted_at` for soft delete. |
| `staff_assignments` | UUID PK, `user_id` FK cascade, `assigned_by_owner_id` FK restrict, `allowed_tasks` JSONB constrained to the task enum, `locked` default true, created_at. Indexed by user and assigner. |
| `platform_configs` | `platform_key` text PK, display name, `is_active` default true, `updated_by` FK restrict, `updated_at`. |
| `orders` | UUID PK, `user_id` FK restrict + index, `platform_key` FK, nullable `assigned_staff_id` FK set null, destination/targeting JSONB/creative, five integer cents columns with a non-negative CHECK, currency default USD, accepted-terms timestamp, status enum default `pending_payment`, nullable `final_spent_cents`, `refunded_cents` default 0, timestamps. Indexed by user, status, platform, assignee, and creation time. |
| `payments` | UUID PK, `order_id` FK restrict + index, unique `gateway_ref`, amount with non-negative CHECK, currency, raw gateway status, verified webhook timestamp, created_at. |
| `audit_logs` | UUID PK, nullable `actor_id` FK set null + index, role snapshot, polymorphic `target_type`/`target_id` text, action, JSONB metadata default `{}`, created_at; indexed by actor, target pair, and time. |

Financial rows intentionally use `ON DELETE RESTRICT`; users soft-delete via
status/deleted_at. Staff assignments cascade with the user. `orders.updated_at`
and `platform_configs.updated_at` are app-level `$onUpdate` timestamps.

## Migration and seed

- Migration: `drizzle/0000_gray_lifeguard.sql` — 6 tables, 4 enums, 12 secondary
  indexes, CHECK constraints, and all foreign keys. It was executed successfully
  against an embedded PostgreSQL-compatible engine to validate the SQL. It has not
  been applied to a Neon instance because no credentials were provided.
- Seed (`scripts/seed.ts`) is idempotent:
  - Upserts one `owner` user from `SEED_OWNER_*` and resets its password on every
    run (and resets `token_version` to 1, invalidating sessions).
  - Upserts three active platform configs: `google_ads` / Google Ads,
    `meta_ads` / Meta Ads, `tiktok_ads` / TikTok Ads.
  - Requires a bootstrap password of at least 12 characters and does not print it.
  - Redacts scrypt hashes if a database error is logged.

## Auth and sessions

- `src/lib/auth/session-token.ts` — stateless session token: base64url JSON claims
  (`sub`, `tv`, `iat`, `exp`) plus an HMAC-SHA-256 signature, verified in constant
  time. Works in both Node and Edge middleware.
- `src/lib/auth/session.ts` — cookie is `httpOnly`, `Secure`, `SameSite=Lax`,
  `path=/`, 7-day max age. On every protected request it re-reads the database and
  requires `status = 'active'`, no `deleted_at`, and `tokenVersion === token.tv`.
  Owners/admins bypass staff task checks; `staff` requires an unlocked
  `staff_assignments` row containing the requested task.
- `src/middleware.ts` — optimistic edge guard for `/dashboard` and `/orders` that
  returns a proper 307 to `/login` for missing, malformed, unsigned, or expired
  tokens. The layout/server component remains authoritative for DB state.
- `src/app/login/actions.ts` — server action with scrypt verification, generic
  invalid-credentials errors, and open-redirect-safe `next` handling.
- `src/lib/actions/auth.ts` — logout action.
- `bumpTokenVersion(userId)` increments `token_version`, immediately invalidating
  existing sessions; wire it into password reset/role changes in Stage 2.
- `requireUserApi()` is provided for future Route Handlers (401 JSON).

Server Actions are same-origin via Next's built-in checks; `SameSite=Lax` adds
defense in depth. Rate limiting, email verification, and password reset flows are
Stage 2.

## PWA and performance shell

- `src/app/manifest.ts` plus generated 192/512/maskable PNGs and SVG icon.
- `public/sw.js` caches **only** `/_next/static/` and public static assets. It never
  caches HTML, `/api/*`, `/auth/*`, `/payment*`, `/checkout*`, or `/settlement*`;
  all other requests are network-only and are not written to Cache Storage.
- Service worker registration is production-only and isolated in a small client
  component (`PwaRegister`).
- `loading.tsx` exists for `/`, `/login`, `/dashboard`, and `/orders`, with shared
  skeleton components. Pages use Server Components by default; only the login form
  and PWA registration are client leaves.
- Design tokens are navy/white in `src/app/globals.css`; the shell is a server
  component (`AppShell`) with navy sidebar and white content.

## Environment separation

`.env.example` keeps secrets server-only and never uses `NEXT_PUBLIC_` for them:

- Server-only: `DATABASE_URL`, `SESSION_SECRET`, `PAYMENT_GATEWAY_SECRET`,
  `PAYMENT_WEBHOOK_SECRET`, `AD_API_TOKEN`, and `SEED_OWNER_*`.
- Client-safe: `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SITE_NAME`,
  `NEXT_PUBLIC_SUPPORT_URL` (non-secret public configuration).

`SESSION_SECRET` is used to sign cookies; payment and ad tokens are not read by
Stage 1 code but are reserved for Stage 2 webhook/gateway/ad API integrations.

## Verification performed

```bash
npm run typecheck   # 0 errors
npm run build       # success; /, /login static; /dashboard, /orders dynamic
```

- The migration SQL was executed against an embedded PostgreSQL-compatible engine
  with all six tables created.
- Smoke tests: `/` 200, `/login` 200, `/dashboard` and `/orders` anonymous 307 to
  `/login`, malformed/expired session cookies 307, manifest/service worker/icons 200.
- A correctly signed but unknown user passes the middleware and is redirected by the
  authenticated layout after the DB lookup (Next serves a meta-refresh 200 for this
  layout-level redirect; no protected data is rendered).
- Seed validation was tested (missing/short password fails clearly); the DB write
  path reached the insert and failed only against the intentionally unavailable
  local PostgreSQL endpoint.
- End-to-end login against Neon was not run because no credentials were available.

## Deliberately not in Stage 1

Order creation, payment gateway integration/webhook verification, staff assignment
management screens, audit-log writes, rate limiting, email verification, and
password reset are Stage 2. The schema, auth helpers, and migration are ready for
them.
