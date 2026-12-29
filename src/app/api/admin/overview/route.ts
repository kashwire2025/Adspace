import { and, eq, inArray, isNull, sql } from "drizzle-orm";

import { requireUserApi } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { auditLogs, orders, platformConfigs, users } from "@/lib/db/schema";
import { errorResponse, jsonResponse } from "@/lib/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const auth = await requireUserApi();
  if (auth.response) return auth.response;
  const user = auth.user;
  if (!user || user.role !== "owner") return errorResponse("Forbidden", 403);

  const db = getDb();

  const [stats] = await db
    .select({
      total: sql<number>`count(*)::int`,
      pendingPayment: sql<number>`count(*) filter (where ${orders.status} = 'pending_payment')::int`,
      paid: sql<number>`count(*) filter (where ${orders.status} in ('paid', 'in_review', 'live', 'paused_pending_settlement', 'refunded', 'partially_refunded', 'settled'))::int`,
      paused: sql<number>`count(*) filter (where ${orders.status} = 'paused_pending_settlement')::int`,
      refunded: sql<number>`count(*) filter (where ${orders.status} = 'refunded')::int`,
      partiallyRefunded: sql<number>`count(*) filter (where ${orders.status} = 'partially_refunded')::int`,
      settled: sql<number>`count(*) filter (where ${orders.status} = 'settled')::int`,
      adSpendUsd: sql<number>`coalesce(sum(${orders.adSpendCents}),0)::bigint`,
    })
    .from(orders);

  const financialRows = await db
    .select({
      currency: orders.currency,
      grossRevenue: sql<number>`coalesce(sum(${orders.totalChargedCents}) filter (where ${orders.status} in ('paid', 'in_review', 'live', 'paused_pending_settlement', 'partially_refunded', 'refunded', 'settled')),0)::bigint`,
      commission: sql<number>`coalesce(sum(${orders.commissionCents} - ${orders.refundedCents}) filter (where ${orders.status} in ('paid', 'in_review', 'live', 'paused_pending_settlement', 'partially_refunded', 'refunded', 'settled')),0)::bigint`,
      refunded: sql<number>`coalesce(sum(${orders.refundedCents}) filter (where ${orders.status} in ('partially_refunded', 'refunded')),0)::bigint`,
    })
    .from(orders)
    .groupBy(orders.currency);

  const [staffCount] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(users)
    .where(and(eq(users.role, "staff"), eq(users.status, "active"), isNull(users.deletedAt)));

  const [platformCount] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(platformConfigs)
    .where(eq(platformConfigs.isActive, true));

  const mismatches = await db
    .select()
    .from(auditLogs)
    .where(inArray(auditLogs.action, ["webhook_amount_mismatch", "paystack_amount_mismatch"]))
    .orderBy(sql`${auditLogs.createdAt} desc`)
    .limit(10);

  return jsonResponse(
    {
      orders: {
        total: stats?.total ?? 0,
        pending_payment: stats?.pendingPayment ?? 0,
        paid: stats?.paid ?? 0,
        paused_pending_settlement: stats?.paused ?? 0,
        refunded: stats?.refunded ?? 0,
        partially_refunded: stats?.partiallyRefunded ?? 0,
        settled: stats?.settled ?? 0,
      },
      financials: {
        gross_revenue_by_currency: financialRows.map((row) => ({ currency: row.currency, amount_cents: Number(row.grossRevenue) })),
        campaign_budget_usd_cents: Number(stats?.adSpendUsd ?? 0),
        commission_retained_by_currency: financialRows.map((row) => ({ currency: row.currency, amount_cents: Number(row.commission) })),
        total_refunded_by_currency: financialRows.map((row) => ({ currency: row.currency, amount_cents: Number(row.refunded) })),
      },
      active_staff: staffCount?.c ?? 0,
      enabled_platforms: platformCount?.c ?? 0,
      recent_mismatches: mismatches,
    },
    200,
  );
}
