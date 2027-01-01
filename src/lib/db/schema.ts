import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  char,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", ["owner", "admin", "staff", "user"]);

export const userStatusEnum = pgEnum("user_status", ["active", "suspended", "deleted"]);

export const orderStatusEnum = pgEnum("order_status", [
  "draft",
  "pending_payment",
  "paid",
  "in_review",
  "live",
  "rejected",
  "paused_pending_settlement",
  "refunded",
  "partially_refunded",
  "settled",
]);

export type AllowedTask =
  | "review_orders"
  | "launch_campaigns"
  | "settle_refunds";

export type UserRole = (typeof userRoleEnum.enumValues)[number];
export type UserStatus = (typeof userStatusEnum.enumValues)[number];
export type OrderStatus = (typeof orderStatusEnum.enumValues)[number];

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    country: char("country", { length: 2 }),
    role: userRoleEnum("role").notNull().default("user"),
    status: userStatusEnum("status").notNull().default("active"),
    tokenVersion: integer("token_version").notNull().default(1),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    passwordHash: text("password_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    check("users_token_version_check", sql`token_version >= 1`),
    check("users_country_code_check", sql`country IS NULL OR country ~ '^[A-Z]{2}
    uniqueIndex("users_email_key").on(table.email),
  ],
);

export const staffAssignments = pgTable(
  "staff_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    assignedByOwnerId: uuid("assigned_by_owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    allowedTasks: jsonb("allowed_tasks")
      .$type<AllowedTask[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    locked: boolean("locked").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_staff_assignment_user").on(table.userId),
  ],
);

export const platformConfigs = pgTable(
  "platform_configs",
  {
    platformKey: text("platform_key").primaryKey(),
    displayName: text("display_name").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    updatedBy: uuid("updated_by")
      .references(() => users.id, { onDelete: "set null" }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
);

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    platformKey: text("platform_key")
      .notNull()
      .references(() => platformConfigs.platformKey, { onDelete: "restrict" }),
    assignedStaffId: uuid("assigned_staff_id").references(() => users.id, {
      onDelete: "set null",
    }),
    destinationUrl: text("destination_url").notNull(),
    targetingJson: jsonb("targeting_json")
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    creativeUrl: text("creative_url"),
    adSpendCents: integer("ad_spend_cents").notNull(),
    commissionCents: integer("commission_cents").notNull(),
    gatewayFeeCents: integer("gateway_fee_cents").notNull(),
    fxBufferCents: integer("fx_buffer_cents").notNull().default(0),
    totalChargedCents: integer("total_charged_cents").notNull(),
    currency: char("currency", { length: 3 }).notNull(),
    termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }).notNull(),
    status: orderStatusEnum("status").notNull().default("pending_payment"),
    finalSpentCents: integer("final_spent_cents"),
    refundedCents: integer("refunded_cents"),
    isPublicShareEnabled: boolean("is_public_share_enabled").notNull().default(false),
    publicSlug: text("public_slug"),
    publicShareUpdatedAt: timestamp("public_share_updated_at", { withTimezone: true }),
    refundDisbursedAt: timestamp("refund_disbursed_at", { withTimezone: true }),
    gatewayRefundRef: text("gateway_refund_ref"),
    rejectionReason: text("rejection_reason"),
    rejectedPlatform: text("rejected_platform"),
    rejectedAt: timestamp("rejected_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    check("orders_ad_spend_cents_check", sql`ad_spend_cents > 0`),
    check("orders_commission_cents_check", sql`commission_cents >= 0`),
    check("orders_gateway_fee_cents_check", sql`gateway_fee_cents >= 0`),
    check("orders_fx_buffer_cents_check", sql`fx_buffer_cents >= 0`),
    check("orders_total_charged_cents_check", sql`total_charged_cents > 0`),
    check("orders_final_spent_cents_check", sql`final_spent_cents IS NULL OR final_spent_cents >= 0`),
    check("orders_refunded_cents_check", sql`refunded_cents IS NULL OR refunded_cents >= 0`),
    check("chk_total_matches_parts", sql`total_charged_cents = commission_cents + gateway_fee_cents + fx_buffer_cents OR total_charged_cents = ad_spend_cents + commission_cents + gateway_fee_cents + fx_buffer_cents`),
    index("idx_orders_user_created").on(table.userId, table.createdAt.desc()),
    index("idx_orders_status_created").on(table.status, table.createdAt.desc()),
    index("idx_orders_platform_status").on(table.platformKey, table.status),
    uniqueIndex("uq_orders_public_slug").on(table.publicSlug).where(sql`${table.publicSlug} IS NOT NULL`),
  ],
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    gatewayRef: text("gateway_ref").notNull(),
    amountPaidCents: integer("amount_paid_cents").notNull(),
    currency: char("currency", { length: 3 }).notNull(),
    rawStatus: text("raw_status").notNull(),
    webhookVerifiedAt: timestamp("webhook_verified_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("payments_amount_paid_cents_check", sql`amount_paid_cents > 0`),
    uniqueIndex("payments_gateway_ref_key").on(table.gatewayRef),
    index("idx_payments_order_id").on(table.orderId),
  ],
);


export const paymentAttempts = pgTable(
  "payment_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "restrict" }),
    provider: text("provider").notNull().default("paystack"),
    method: text("method").notNull(),
    providerRef: text("provider_ref").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    currency: char("currency", { length: 3 }).notNull(),
    amountMinor: integer("amount_minor").notNull(),
    serviceAmountMinor: integer("service_amount_minor").notNull(),
    gatewayFeeMinor: integer("gateway_fee_minor").notNull(),
    fxRate: text("fx_rate"),
    fxRateSource: text("fx_rate_source"),
    fxQuotedAt: timestamp("fx_quoted_at", { withTimezone: true }),
    status: text("status").notNull().default("initialized"),
    checkoutUrl: text("checkout_url").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    transferDetails: jsonb("transfer_details").$type<{ accountName: string; accountNumber: string; bankName: string; expiresAt: string }>(),
  },
  (table) => [
    check("payment_attempts_amount_minor_check", sql`amount_minor > 0`),
    check("payment_attempts_service_amount_check", sql`service_amount_minor >= 0`),
    check("payment_attempts_gateway_fee_check", sql`gateway_fee_minor >= 0`),
    uniqueIndex("payment_attempts_provider_ref_key").on(table.providerRef),
    uniqueIndex("payment_attempts_idempotency_key_key").on(table.idempotencyKey),
    index("idx_payment_attempts_order_created").on(table.orderId, table.createdAt.desc()),
    uniqueIndex("payment_attempts_one_active_per_order_idx").on(table.orderId).where(sql`${table.status} IN ('initializing', 'initialized')`),
  ],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    // System-originated events have no human role; keep this nullable and text
    // so "system" is representable independently of the user_role enum.
    actorRoleSnapshot: text("actor_role_snapshot"),
    targetType: text("target_type").notNull(),
    targetId: text("target_id").notNull(),
    action: text("action").notNull(),
    metadataJson: jsonb("metadata_json")
      .notNull()
      .default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_audit_logs_created").on(table.createdAt.desc()),
  ],
);

export const emailVerificationTokens = pgTable(
  "email_verification_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("email_verification_tokens_token_hash_key").on(table.tokenHash),
    index("idx_email_verification_tokens_expires_at").on(table.expiresAt),
    index("idx_email_verification_tokens_user_id").on(table.userId),
  ],
);

export const campaignMetricsDaily = pgTable(
  "campaign_metrics_daily",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    metricDate: date("metric_date", { mode: "date" }).notNull(),
    impressions: bigint("impressions", { mode: "number" }).notNull().default(0),
    reach: bigint("reach", { mode: "number" }).notNull().default(0),
    clicks: bigint("clicks", { mode: "number" }).notNull().default(0),
    countryBreakdown: jsonb("country_breakdown").notNull().default(sql`'{}'::jsonb`),
    regionBreakdown: jsonb("region_breakdown").notNull().default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_order_metric_date").on(table.orderId, table.metricDate),
    index("idx_campaign_metrics_daily_date").on(table.metricDate.desc()),
  ],
);

export const emailEvents = pgTable(
  "email_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventKey: text("event_key").notNull(),
    eventType: text("event_type").notNull(),
    recipientEmail: text("recipient_email").notNull(),
    status: text("status").notNull().default("sent"),
    providerMessageId: text("provider_message_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("email_events_event_key_key").on(table.eventKey),
    index("idx_email_events_created_at").on(table.createdAt.desc()),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type StaffAssignment = typeof staffAssignments.$inferSelect;
export type PlatformConfig = typeof platformConfigs.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;


export const hostedAdStatusEnum = pgEnum("hosted_ad_status", [
  "pending_payment",
  "screening",
  "pending_review",
  "published",
  "rejected",
  "suspended",
  "expired",
]);

export const hostedAds = pgTable(
  "hosted_ads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    advertiserId: uuid("advertiser_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    description: text("description").notNull(),
    destinationUrl: text("destination_url").notNull(),
    creativeUrl: text("creative_url").notNull(),
    creativeFileId: text("creative_file_id"),
    categories: jsonb("categories").$type<string[]>().notNull(),
    packageTier: text("package_tier"),
    publicContactEmail: text("public_contact_email"),
    showPublicContactEmail: boolean("show_public_contact_email").notNull().default(false),
    durationDays: integer("duration_days").notNull(),
    priceCents: integer("price_cents").notNull(),
    currency: char("currency", { length: 3 }).notNull().default("USD"),
    status: hostedAdStatusEnum("status").notNull().default("pending_payment"),
    moderationReason: text("moderation_reason"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("hosted_ads_duration_days_check", sql`duration_days BETWEEN 1 AND 365`),
    check("hosted_ads_public_contact_email_check", sql`show_public_contact_email = false OR public_contact_email IS NOT NULL`),
    check("hosted_ads_package_tier_check", sql`package_tier IS NULL OR package_tier IN ('standard', 'premium')`),
    check("hosted_ads_price_check", sql`price_cents > 0`),
    index("idx_hosted_ads_public").on(table.status, table.expiresAt, table.publishedAt),
    index("idx_hosted_ads_advertiser").on(table.advertiserId, table.createdAt.desc()),
  ],
);

export const hostedAdPaymentAttempts = pgTable(
  "hosted_ad_payment_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hostedAdId: uuid("hosted_ad_id").notNull().references(() => hostedAds.id, { onDelete: "restrict" }),
    provider: text("provider").notNull().default("paystack"),
    providerRef: text("provider_ref").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    method: text("method").notNull(),
    currency: char("currency", { length: 3 }).notNull(),
    amountMinor: integer("amount_minor").notNull(),
    gatewayFeeMinor: integer("gateway_fee_minor").notNull(),
    status: text("status").notNull().default("initializing"),
    checkoutUrl: text("checkout_url").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("hosted_ad_payment_amount_check", sql`amount_minor > 0`),
    check("hosted_ad_payment_gateway_fee_check", sql`gateway_fee_minor >= 0`),
    uniqueIndex("hosted_ad_payment_provider_ref_key").on(table.providerRef),
    uniqueIndex("hosted_ad_payment_idempotency_key_key").on(table.idempotencyKey),
    index("idx_hosted_ad_payment_ad").on(table.hostedAdId, table.createdAt.desc()),
    uniqueIndex("hosted_ad_payment_attempts_one_active_per_ad_idx").on(table.hostedAdId).where(sql`${table.status} IN ('initializing', 'initialized')`),
  ],
);

export const hostedAdReports = pgTable(
  "hosted_ad_reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hostedAdId: uuid("hosted_ad_id").notNull().references(() => hostedAds.id, { onDelete: "cascade" }),
    reason: text("reason").notNull(),
    details: text("details"),
    reporterEmail: text("reporter_email"),
    status: text("status").notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_hosted_ad_reports_status").on(table.status, table.createdAt.desc())],
);
`),
    uniqueIndex("users_email_key").on(table.email),
  ],
);

export const staffAssignments = pgTable(
  "staff_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    assignedByOwnerId: uuid("assigned_by_owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    allowedTasks: jsonb("allowed_tasks")
      .$type<AllowedTask[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    locked: boolean("locked").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_staff_assignment_user").on(table.userId),
  ],
);

export const platformConfigs = pgTable(
  "platform_configs",
  {
    platformKey: text("platform_key").primaryKey(),
    displayName: text("display_name").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    updatedBy: uuid("updated_by")
      .references(() => users.id, { onDelete: "set null" }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
);

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    platformKey: text("platform_key")
      .notNull()
      .references(() => platformConfigs.platformKey, { onDelete: "restrict" }),
    assignedStaffId: uuid("assigned_staff_id").references(() => users.id, {
      onDelete: "set null",
    }),
    destinationUrl: text("destination_url").notNull(),
    targetingJson: jsonb("targeting_json")
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    creativeUrl: text("creative_url"),
    adSpendCents: integer("ad_spend_cents").notNull(),
    commissionCents: integer("commission_cents").notNull(),
    gatewayFeeCents: integer("gateway_fee_cents").notNull(),
    fxBufferCents: integer("fx_buffer_cents").notNull().default(0),
    totalChargedCents: integer("total_charged_cents").notNull(),
    currency: char("currency", { length: 3 }).notNull(),
    termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }).notNull(),
    status: orderStatusEnum("status").notNull().default("pending_payment"),
    finalSpentCents: integer("final_spent_cents"),
    refundedCents: integer("refunded_cents"),
    isPublicShareEnabled: boolean("is_public_share_enabled").notNull().default(false),
    publicSlug: text("public_slug"),
    publicShareUpdatedAt: timestamp("public_share_updated_at", { withTimezone: true }),
    refundDisbursedAt: timestamp("refund_disbursed_at", { withTimezone: true }),
    gatewayRefundRef: text("gateway_refund_ref"),
    rejectionReason: text("rejection_reason"),
    rejectedPlatform: text("rejected_platform"),
    rejectedAt: timestamp("rejected_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    check("orders_ad_spend_cents_check", sql`ad_spend_cents > 0`),
    check("orders_commission_cents_check", sql`commission_cents >= 0`),
    check("orders_gateway_fee_cents_check", sql`gateway_fee_cents >= 0`),
    check("orders_fx_buffer_cents_check", sql`fx_buffer_cents >= 0`),
    check("orders_total_charged_cents_check", sql`total_charged_cents > 0`),
    check("orders_final_spent_cents_check", sql`final_spent_cents IS NULL OR final_spent_cents >= 0`),
    check("orders_refunded_cents_check", sql`refunded_cents IS NULL OR refunded_cents >= 0`),
    check("chk_total_matches_parts", sql`total_charged_cents = commission_cents + gateway_fee_cents + fx_buffer_cents OR total_charged_cents = ad_spend_cents + commission_cents + gateway_fee_cents + fx_buffer_cents`),
    index("idx_orders_user_created").on(table.userId, table.createdAt.desc()),
    index("idx_orders_status_created").on(table.status, table.createdAt.desc()),
    index("idx_orders_platform_status").on(table.platformKey, table.status),
    uniqueIndex("uq_orders_public_slug").on(table.publicSlug).where(sql`${table.publicSlug} IS NOT NULL`),
  ],
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    gatewayRef: text("gateway_ref").notNull(),
    amountPaidCents: integer("amount_paid_cents").notNull(),
    currency: char("currency", { length: 3 }).notNull(),
    rawStatus: text("raw_status").notNull(),
    webhookVerifiedAt: timestamp("webhook_verified_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("payments_amount_paid_cents_check", sql`amount_paid_cents > 0`),
    uniqueIndex("payments_gateway_ref_key").on(table.gatewayRef),
    index("idx_payments_order_id").on(table.orderId),
  ],
);


export const paymentAttempts = pgTable(
  "payment_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "restrict" }),
    provider: text("provider").notNull().default("paystack"),
    method: text("method").notNull(),
    providerRef: text("provider_ref").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    currency: char("currency", { length: 3 }).notNull(),
    amountMinor: integer("amount_minor").notNull(),
    serviceAmountMinor: integer("service_amount_minor").notNull(),
    gatewayFeeMinor: integer("gateway_fee_minor").notNull(),
    fxRate: text("fx_rate"),
    fxRateSource: text("fx_rate_source"),
    fxQuotedAt: timestamp("fx_quoted_at", { withTimezone: true }),
    status: text("status").notNull().default("initialized"),
    checkoutUrl: text("checkout_url").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    transferDetails: jsonb("transfer_details").$type<{ accountName: string; accountNumber: string; bankName: string; expiresAt: string }>(),
  },
  (table) => [
    check("payment_attempts_amount_minor_check", sql`amount_minor > 0`),
    check("payment_attempts_service_amount_check", sql`service_amount_minor >= 0`),
    check("payment_attempts_gateway_fee_check", sql`gateway_fee_minor >= 0`),
    uniqueIndex("payment_attempts_provider_ref_key").on(table.providerRef),
    uniqueIndex("payment_attempts_idempotency_key_key").on(table.idempotencyKey),
    index("idx_payment_attempts_order_created").on(table.orderId, table.createdAt.desc()),
  ],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    // System-originated events have no human role; keep this nullable and text
    // so "system" is representable independently of the user_role enum.
    actorRoleSnapshot: text("actor_role_snapshot"),
    targetType: text("target_type").notNull(),
    targetId: text("target_id").notNull(),
    action: text("action").notNull(),
    metadataJson: jsonb("metadata_json")
      .notNull()
      .default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_audit_logs_created").on(table.createdAt.desc()),
  ],
);

export const emailVerificationTokens = pgTable(
  "email_verification_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("email_verification_tokens_token_hash_key").on(table.tokenHash),
    index("idx_email_verification_tokens_expires_at").on(table.expiresAt),
    index("idx_email_verification_tokens_user_id").on(table.userId),
  ],
);

export const campaignMetricsDaily = pgTable(
  "campaign_metrics_daily",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    metricDate: date("metric_date", { mode: "date" }).notNull(),
    impressions: bigint("impressions", { mode: "number" }).notNull().default(0),
    reach: bigint("reach", { mode: "number" }).notNull().default(0),
    clicks: bigint("clicks", { mode: "number" }).notNull().default(0),
    countryBreakdown: jsonb("country_breakdown").notNull().default(sql`'{}'::jsonb`),
    regionBreakdown: jsonb("region_breakdown").notNull().default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_order_metric_date").on(table.orderId, table.metricDate),
    index("idx_campaign_metrics_daily_date").on(table.metricDate.desc()),
  ],
);

export const emailEvents = pgTable(
  "email_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventKey: text("event_key").notNull(),
    eventType: text("event_type").notNull(),
    recipientEmail: text("recipient_email").notNull(),
    status: text("status").notNull().default("sent"),
    providerMessageId: text("provider_message_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("email_events_event_key_key").on(table.eventKey),
    index("idx_email_events_created_at").on(table.createdAt.desc()),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type StaffAssignment = typeof staffAssignments.$inferSelect;
export type PlatformConfig = typeof platformConfigs.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;


export const hostedAdStatusEnum = pgEnum("hosted_ad_status", [
  "pending_payment",
  "screening",
  "pending_review",
  "published",
  "rejected",
  "suspended",
  "expired",
]);

export const hostedAds = pgTable(
  "hosted_ads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    advertiserId: uuid("advertiser_id").notNull().references(() => users.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    description: text("description").notNull(),
    destinationUrl: text("destination_url").notNull(),
    creativeUrl: text("creative_url").notNull(),
    creativeFileId: text("creative_file_id"),
    categories: jsonb("categories").$type<string[]>().notNull(),
    packageTier: text("package_tier"),
    publicContactEmail: text("public_contact_email"),
    showPublicContactEmail: boolean("show_public_contact_email").notNull().default(false),
    durationDays: integer("duration_days").notNull(),
    priceCents: integer("price_cents").notNull(),
    currency: char("currency", { length: 3 }).notNull().default("USD"),
    status: hostedAdStatusEnum("status").notNull().default("pending_payment"),
    moderationReason: text("moderation_reason"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("hosted_ads_duration_days_check", sql`duration_days BETWEEN 1 AND 365`),
    check("hosted_ads_public_contact_email_check", sql`show_public_contact_email = false OR public_contact_email IS NOT NULL`),
    check("hosted_ads_package_tier_check", sql`package_tier IS NULL OR package_tier IN ('standard', 'premium')`),
    check("hosted_ads_price_check", sql`price_cents > 0`),
    index("idx_hosted_ads_public").on(table.status, table.expiresAt, table.publishedAt),
    index("idx_hosted_ads_advertiser").on(table.advertiserId, table.createdAt.desc()),
  ],
);

export const hostedAdPaymentAttempts = pgTable(
  "hosted_ad_payment_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hostedAdId: uuid("hosted_ad_id").notNull().references(() => hostedAds.id, { onDelete: "restrict" }),
    provider: text("provider").notNull().default("paystack"),
    providerRef: text("provider_ref").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    method: text("method").notNull(),
    currency: char("currency", { length: 3 }).notNull(),
    amountMinor: integer("amount_minor").notNull(),
    gatewayFeeMinor: integer("gateway_fee_minor").notNull(),
    status: text("status").notNull().default("initializing"),
    checkoutUrl: text("checkout_url").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("hosted_ad_payment_amount_check", sql`amount_minor > 0`),
    check("hosted_ad_payment_gateway_fee_check", sql`gateway_fee_minor >= 0`),
    uniqueIndex("hosted_ad_payment_provider_ref_key").on(table.providerRef),
    uniqueIndex("hosted_ad_payment_idempotency_key_key").on(table.idempotencyKey),
    index("idx_hosted_ad_payment_ad").on(table.hostedAdId, table.createdAt.desc()),
  ],
);

export const hostedAdReports = pgTable(
  "hosted_ad_reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hostedAdId: uuid("hosted_ad_id").notNull().references(() => hostedAds.id, { onDelete: "cascade" }),
    reason: text("reason").notNull(),
    details: text("details"),
    reporterEmail: text("reporter_email"),
    status: text("status").notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_hosted_ad_reports_status").on(table.status, table.createdAt.desc())],
);
