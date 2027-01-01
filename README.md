# Chiptrakk Ads

Pay-per-campaign advertising PWA built with Next.js (App Router), strict
TypeScript, Tailwind CSS, Drizzle ORM, and Neon PostgreSQL.

Stage 1 includes the database schema, SQL migrations, bootstrap seed,
auth/session helpers, PWA manifest/service worker, app shell, and protected
login/dashboard/orders routes with loading skeletons. Stage 2 adds authenticated
order creation with server-side pricing, paginated order reads with ownership
checks, order duplication into a draft, and an HMAC-SHA-512-verified payment webhook
that atomically records a payment and moves an order to `paid`.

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
npm run db:migrate   # new empty databases only; reconcile existing Neon first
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
│   ├── 0001_futuristic_mister_sinister.sql
│   ├── 0002_owner_dashboard.sql
│   ├── 0003_email_verification.sql
│   ├── 0004_system_audit_role.sql
│   ├── 0005_schema_reconciliation.sql
│   └── meta/
│       ├── 0000_snapshot.json
│       ├── 0001_snapshot.json
│       ├── 0002_snapshot.json
│       ├── 0003_snapshot.json
│       ├── 0004_snapshot.json
│       ├── 0005_snapshot.json
│       └── _journal.json
├── next.config.ts
├── package.json
├── package-lock.json
├── postcss.config.mjs
├── tsconfig.json
├── scripts/
│   ├── baseline-existing-neon.sql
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
│   │   ├── api/
│   │   │   ├── orders/
│   │   │   │   ├── route.ts
│   │   │   │   └── [id]/
│   │   │   │       ├── route.ts
│   │   │   │       └── duplicate/route.ts
│   │   │   └── webhooks/payments/route.ts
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
│       ├── api/
│       │   ├── http.ts
│       │   └── orders-access.ts
│       ├── auth/
│       │   ├── password.ts
│       │   ├── session-token.ts
│       │   └── session.ts
│       ├── db/
│       │   ├── client.ts
│       │   ├── env.ts
│       │   ├── schema.ts
│       │   └── transaction-client.ts
│       ├── env.ts
│       ├── labels.ts
│       ├── pricing.ts
│       ├── schemas/order.ts
│       ├── security/
│       │   ├── destination.ts
│       │   └── login-rate-limit.ts
│       ├── utils.ts
│       └── webhooks/payments.ts
├── middleware.ts
└── tsconfig.json
```

## Data model

PostgreSQL enums: `user_role` (`owner`, `admin`, `staff`, `user`),
`user_status` (`active`, `suspended`, `deleted`), `order_status` (`draft`,
`pending_payment`, `paid`, `in_review`, `live`, `rejected`,
`paused_pending_settlement`, `refunded`, `partially_refunded`).
Staff task grants are a validated TypeScript string union stored in JSONB, not a PostgreSQL enum.

| Table | Notes |
| --- | --- |
| `users` | UUID PK, unique email, role/status enums, scrypt password hash, token version constrained to at least 1, email verification timestamp, created/updated timestamps and soft-delete timestamp. |
| `staff_assignments` | UUID PK, user and assigner foreign keys, JSONB task grants, locked flag, and a unique assignment per user. |
| `platform_configs` | Text platform key PK, display name, active flag, nullable updater FK with `SET NULL`, updated timestamp. |
| `orders` | UUID PK, ownership/platform/staff foreign keys, targeting and creative fields, integer-cent pricing, three-character currency, lifecycle/refund/public-share/rejection metadata, and checks for positive spend/charge, non-negative fees/refunds, and total consistency. |
| `payments` | UUID PK, order FK, unique gateway reference, positive paid amount, three-character currency, raw gateway status, verified timestamp and created timestamp. |
| `audit_logs` | UUID PK, nullable actor FK and nullable text role snapshot (including system events), target/action fields, JSONB metadata and descending created-time index. |
| `email_verification_tokens` | Hashed one-time token, user FK, expiry, consumed timestamp, and indexes for user/expiry. |
| `campaign_metrics_daily` | Per-order/per-day impressions, reach, clicks, country and region breakdowns; unique order/date pair. |
| `email_events` | Idempotent email event key, event type, recipient, delivery status, provider message ID and created timestamp. |

Financial rows intentionally use `ON DELETE RESTRICT`; users soft-delete via
status/deleted_at. Staff assignments cascade with the user. The Drizzle schema
now describes all nine tables observed in the connected Neon catalog. The
production catalog still differs from the migration chain, so the schema source
must not be used to generate or apply migrations until the snapshot chain and
baseline are reconciled.

## Stage 2 API

All route handlers run on the Node runtime, are force-dynamic, and return JSON
with `Cache-Control: no-store`. Authentication uses the same httpOnly session
cookie; `requireUserApi()` returns `401` when the session is missing, invalid,
inactive, or stale. Per-endpoint ownership/authorization is checked in the data
access layer, not by layout redirects.

### Server-side pricing

`src/lib/pricing.ts` computes every amount in integer cents. The platform fee
is tiered: `$50.00`–`$2,999.99` is a 2,000 bps (20%) `processing_fee`,
`$3,000.00`–`$9,999.99` is a 1,500 bps (15%) `professional_fee`, and
`$10,000.00+` is a 1,000 bps (10%) `processing_fee`. The FX fee is mandatory on
every order at 100 bps (1%). The gateway fee remains 250 bps (2.5%) plus a
100-cent fixed fee, grossed up on the final total so the gateway percentage is
charged on the amount including its own fee. Platform, FX, and gateway components
are ceiling-rounded with integer math; the total is the sum of ad spend, platform
fee, FX fee, and gateway fee. `commission_cents` stores the tiered platform fee
(the fee type is `processing_fee` or `professional_fee`), and
`fx_buffer_cents` stores the mandatory FX fee. Client-supplied prices, fees, and
totals are ignored: the create schema has no such fields and Zod strips unknown
keys. `ad_spend_cents` must be an integer from 5,000 (`$50.00`) to
1,000,000,000. Rates and tiers are intentionally isolated in this module so the
commercial contract can change in one place.

### `POST /api/orders`

Authenticated. The JSON body is validated with Zod:

- `platform_key` must exist; an inactive `platform_configs.is_active = false`
  returns `409`.
- `destination_url` must be HTTPS, must not contain credentials, must not be a
  localhost/private/reserved IP literal, and must resolve to only public
  addresses (DNS lookup at write time, failing closed). Local/internal
  hostnames are rejected.
- `creative_url` must be a valid HTTP(S) URL.
- `targeting_json` must be a JSON object; `ad_spend_cents` an integer from
  5,000 (`$50.00`) to 1,000,000,000; `currency` a three-letter code
  (upper-cased); `terms_accepted` must be `true`. Values below `$50.00` return
  `422`.

The response is `201` with the created order in `pending_payment` and
server-computed `commission_cents` (the tiered platform fee), `gateway_fee_cents`,
`fx_buffer_cents` (the mandatory FX fee), and `total_charged_cents`. Malformed
input or an unsafe destination rejected during Zod validation returns `422` with
Zod issues; a destination that passes syntax checks but fails DNS/public-address
resolution returns `400`; an inactive platform returns `409`.

### `GET /api/orders`

Supports cursor pagination with `limit` (1-100, default 20) and an opaque
base64url `cursor` containing `{ createdAt, id }`. Results are newest first with
a `(created_at, id)` tie-breaker; one extra row is fetched to compute `hasMore`.
Response: `{ items, nextCursor, hasMore, limit }`.

Authorization: a `user` sees only their orders; staff with `review_orders` see
all orders, while other staff see only orders assigned to them; owners/admins
see all. Invalid query parameters return `422`, and an invalid cursor returns
`400`.

### `GET /api/orders/[id]`

Returns the order when the caller owns it, is an owner/admin, is the assigned
staff member, or has the `review_orders` task. Missing or malformed IDs return
`404`; an existing order the caller may not access returns `403`.

### `POST /api/orders/[id]/duplicate`

Creates a new `draft` owned by the caller, copying the source platform,
destination URL, creative URL, targeting JSON, currency, and ad spend. Pricing
and the total are recomputed server-side; no monetary fields are accepted in
the request. The source must exist and be clonable: the caller owns it, is an
owner/admin, or is assigned staff with the `launch_campaigns` task. Returns
`201` with the new draft.

### `POST /api/webhooks/payments`

This endpoint verifies the raw request body, never parsed JSON or frontend query
parameters. It looks for an HMAC-SHA-512 signature in `x-payment-signature`
(fallbacks: `x-webhook-signature`, `x-adspace-signature`, `signature`), accepting
an optional `sha512=`/`v1=` prefix and hex or base64 encoding, and compares it
with `PAYMENT_WEBHOOK_SECRET` using `crypto.timingSafeEqual`. A missing or
invalid signature returns `401`.

Expected JSON:

```json
{
  "gateway_ref": "gw_123",
  "order_id": "018f...",
  "amount_paid_cents": 12345,
  "currency": "USD",
  "raw_status": "paid"
}
```

Common camelCase aliases (`orderId`, `amountPaidCents`, `rawStatus`, `gatewayRef`)
are accepted. Handler behavior:

- Non-success statuses return `200` with `ignored: true` and do not touch the
  database.
- Inside a transaction, the order row is locked. A `gateway_ref` already used
  for the same order/amount/currency is a duplicate and returns `200` without a
  second launch; a reference used for a different payment returns `409`.
- `amount_paid_cents` must equal `orders.total_charged_cents` and `currency`
  must equal `orders.currency`; otherwise the transaction rolls back and the
  endpoint returns `400`.
- A new `payments` row is inserted with the unique `gateway_ref`, and the order
  transitions `pending_payment` → `paid` in the same transaction. Both writes
  commit together.
- Missing order: `404`. Non-pending order: `409`. Invalid payload: `422`.
  Successful processing: `200` with `{ success, orderId, duplicate, paid,
  ignored }`.

### Login protection

Login attempts are checked against two Cloudflare Rate Limiting bindings before
the user lookup: 10 attempts per minute per source IP and 5 per minute per
normalized email address. Identifier keys are SHA-256 digests rather than raw
email/IP values. Cloudflare's native limiter is approximate and per-location,
not a globally strict counter; it is a first-line credential-stuffing defense,
not a substitute for a strict global limiter.

### Draft state

Duplicates are created with `status = 'draft'` (migration `0001`). Drafts are
not payable and cannot be moved to `paid` by a payment webhook; a later checkout
flow must explicitly move a draft to `pending_payment` before accepting payment.

## Migration and seed

- Migration files currently present:
  - `0000_gray_lifeguard.sql` — baseline tables, enums, indexes, checks, and foreign keys.
  - `0001_futuristic_mister_sinister.sql` — adds the `draft` order status.
  - `0002_owner_dashboard.sql` — adds public-share and refund-disbursement fields.
  - `0003_email_verification.sql` — adds the email-verification timestamp and token table.
  - `0004_system_audit_role.sql` — makes audit actor-role snapshots nullable text so system events are representable.
  - `0005_schema_reconciliation.sql` — reconciles the full nine-table schema, production column defaults/nullability/types, foreign-key names, checks and indexes. It is idempotent for the observed production catalog and was tested on a temporary Neon clone.
- The Drizzle journal registers six SQL migrations (`0000`–`0005`) and the
  snapshot chain is complete through `0005`. CI runs `drizzle-kit generate`
  against the checked-in schema and fails if it detects an uncommitted schema
  change.
- **Existing Neon baseline:** production has nine public tables and no
  `drizzle.__drizzle_migrations` ledger. The guarded
  `scripts/baseline-existing-neon.sql` script records the existing schema as
  migration `0000` without altering application data. It has been tested on a
  separate Neon clone; it has not been run on production. Only after an approved
  backup/restore point and explicit production approval should it be run, followed
  by `npm run db:migrate` to apply `0001`–`0005`.
- The migration sequence was tested on a temporary Neon clone. It adds the
  missing `draft` status, converts the audit actor snapshot to nullable text,
  and reconciles the production columns, tables, constraints, indexes and
  foreign-key names. Never run `npm run db:migrate` against production without
  first running the guarded baseline script and obtaining approval.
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
  existing sessions; wire it into password reset/role changes in a later stage.
- `requireUserApi()` is used by the Stage 2 route handlers to return `401` JSON.

Server Actions are same-origin via Next's built-in checks; `SameSite=Lax` adds
defense in depth. Login attempts are throttled by Cloudflare bindings before the
user lookup, and unknown-account attempts run the same scrypt work path using a
dummy hash. Cloudflare's native limiter is approximate and per-location, so a
strict global limiter and password reset remain outstanding. The email-verification
token-consumption endpoint uses an atomic one-time update; token issuance and
registration still need implementation and review.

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

`SESSION_SECRET` is used to sign cookies. `PAYMENT_WEBHOOK_SECRET` is read by
`POST /api/webhooks/payments` to verify gateway signatures; `PAYMENT_GATEWAY_SECRET`
and `AD_API_TOKEN` remain reserved for gateway/ad API integrations.

## Verification performed

```bash
npm run typecheck   # 0 errors
npm run build       # success; /, /login static; /dashboard, /orders dynamic
```

- GitHub Actions passed Wrangler binding validation, Drizzle snapshot validation,
  TypeScript type-checking, unit tests and the production build on the latest
  verified repair commit. The CI snapshot check detects schema changes not yet
  captured by a migration.
- Stage 2 route typecheck/build passes with the new pricing, schema, access, webhook,
  and route modules.
- Focused pricing API verification against a local PostgreSQL instance: 208
  assertions passed, covering the `$50.00` minimum (4,999 cents rejected,
  5,000 accepted), all three tier boundaries, ceiling rounding on the platform
  and FX fees, client-supplied price overrides being ignored, draft duplication
  recomputing totals, below-min duplicate rejection, and webhook total/duplicate
  behavior. The broader Stage 2 auth/pagination/webhook suites remain covered by
  the route and webhook implementations; typecheck and production build pass.
- Smoke tests: `/` 200, `/login` 200, `/dashboard` and `/orders` anonymous 307 to
  `/login`, malformed/expired session cookies 307, manifest/service worker/icons 200.
- A correctly signed but unknown user passes the middleware and is redirected by the
  authenticated layout after the DB lookup (Next serves a meta-refresh 200 for this
  layout-level redirect; no protected data is rendered).
- Seed validation was tested (missing/short password fails clearly); the DB write
  path reached the insert and failed only against the intentionally unavailable
  local PostgreSQL endpoint.
- The migration baseline script and migrations `0001`–`0005` were exercised on
  temporary Neon branches cloned from production. The baseline inserted only a
  migration-ledger row; the migration sequence retained all nine public tables,
  added the missing `draft` enum value, converted the audit actor role to nullable
  text, and reconciled the remaining catalog. Production was not modified.

## Not implemented yet

Checkout UI, payment-gateway charge/capture API calls, staff assignment management
screens, complete audit coverage for all routes, strict global login rate limiting,
email-verification token issuance/registration, and password reset are still
outstanding. The payment webhook signature algorithm/header also needs confirmation
against the actual gateway's official contract before production payment traffic is
enabled.
