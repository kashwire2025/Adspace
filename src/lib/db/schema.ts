import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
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
]);

export const allowedTaskEnum = pgEnum("allowed_task", [
  "review_orders",
  "launch_campaigns",
  "settle_refunds",
]);

export type UserRole = (typeof userRoleEnum.enumValues)[number];
export type UserStatus = (typeof userStatusEnum.enumValues)[number];
export type OrderStatus = (typeof orderStatusEnum.enumValues)[number];
export type AllowedTask = (typeof allowedTaskEnum.enumValues)[number];

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull().unique(),
    name: text("name").notNull(),
    role: userRoleEnum("role").notNull().default("user"),
    status: userStatusEnum("status").notNull().default("active"),
    tokenVersion: integer("token_version").notNull().default(1),
    passwordHash: text("password_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [index("users_created_at_idx").on(table.createdAt)],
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
    index("staff_assignments_user_id_idx").on(table.userId),
    index("staff_assignments_assigned_by_owner_id_idx").on(table.assignedByOwnerId),
  ],
);


export const campaignMetricsDaily = pgTable(
  "campaign_metrics_daily",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    metricDate: date("metric_date").notNull(),
    reach: integer("reach").notNull().default(0),
    impressions: integer("impressions").notNull().default(0),
    clicksVisitors: integer("clicks_visitors").notNull().default(0),
    countryBreakdown: jsonb("country_breakdown")
      .$type<Record<string, number>>()
      .notNull()
      .default({}),
    regionBreakdown: jsonb("region_breakdown")
      .$type<Record<string, number>>()
      .notNull()
      .default({}),
    syncedAt: timestamp("synced_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique("campaign_metrics_daily_order_date_unique").on(
      table.orderId,
      table.metricDate,
    ),
    index("campaign_metrics_daily_order_date_idx").on(
      table.orderId,
      table.metricDate,
    ),
    check(
      "campaign_metrics_daily_non_negative_check",
      sql`reach >= 0 AND impressions >= 0 AND clicks_visitors >= 0`,
    ),
  ],
);

export const platformConfigs = pgTable(
  "platform_configs",
  {
    platformKey: text("platform_key").primaryKey(),
    displayName: text("display_name").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    updatedBy: uuid("updated_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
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
      .notNull(),
    creativeUrl: text("creative_url").notNull(),
    adSpendCents: integer("ad_spend_cents").notNull(),
    commissionCents: integer("commission_cents").notNull(),
    gatewayFeeCents: integer("gateway_fee_cents").notNull(),
    fxBufferCents: integer("fx_buffer_cents").notNull(),
    totalChargedCents: integer("total_charged_cents").notNull(),
    currency: text("currency").notNull().default("USD"),
    termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }).notNull(),
    status: orderStatusEnum("status").notNull().default("pending_payment"),
    finalSpentCents: integer("final_spent_cents"),
    refundedCents: integer("refunded_cents").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    publicSlug: text("public_slug").unique(),
    isPublicShareEnabled: boolean("is_public_share_enabled").notNull().default(false),
    liveStartedAt: timestamp("live_started_at", { withTimezone: true }),
    campaignEndsAt: timestamp("campaign_ends_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    check(
      "orders_non_negative_amounts_check",
      sql`ad_spend_cents >= 0
        AND commission_cents >= 0
        AND gateway_fee_cents >= 0
        AND fx_buffer_cents >= 0
        AND total_charged_cents >= 0
        AND refunded_cents >= 0`,
    ),
    index("orders_user_id_idx").on(table.userId),
    index("orders_status_idx").on(table.status),
    index("orders_platform_key_idx").on(table.platformKey),
    index("orders_assigned_staff_id_idx").on(table.assignedStaffId),
    index("orders_created_at_idx").on(table.createdAt),
    index("orders_public_slug_idx").on(table.publicSlug).where(sql`is_public_share_enabled = true`),
  ],
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    gatewayRef: text("gateway_ref").notNull().unique(),
    amountPaidCents: integer("amount_paid_cents").notNull(),
    currency: text("currency").notNull(),
    rawStatus: text("raw_status").notNull(),
    webhookVerifiedAt: timestamp("webhook_verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("payments_non_negative_amount_check", sql`amount_paid_cents >= 0`),
    index("payments_order_id_idx").on(table.orderId),
  ],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    actorRoleSnapshot: text("actor_role_snapshot").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id").notNull(),
    action: text("action").notNull(),
    metadataJson: jsonb("metadata_json")
      .notNull()
      .default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("audit_logs_actor_id_idx").on(table.actorId),
    index("audit_logs_target_idx").on(table.targetType, table.targetId),
    index("audit_logs_created_at_idx").on(table.createdAt),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type StaffAssignment = typeof staffAssignments.$inferSelect;
export type PlatformConfig = typeof platformConfigs.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
