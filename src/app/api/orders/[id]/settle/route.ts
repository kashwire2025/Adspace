import { eq, sql } from "drizzle-orm";

import { requireUserApi } from "@/lib/auth/session";
import { getWebhookDb } from "@/lib/db/transaction-client";
import { orders } from "@/lib/db/schema";
import { getOrderAccess } from "@/lib/api/orders-access";
import { hasStaffTask } from "@/lib/auth/session";
import { errorResponse, jsonResponse } from "@/lib/api/http";
import { writeAuditLog } from "@/lib/admin/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteContext): Promise<Response> {
  const auth = await requireUserApi();
  if (auth.response) return auth.response;
  const user = auth.user;
  if (!user) return errorResponse("Unauthorized", 401);

  // Task scoping: settle_refunds required for staff.
  if (user.role === "staff" && !(await hasStaffTask(user, "settle_refunds"))) {
    return errorResponse("Forbidden", 403);
  }

  const { id } = await params;
  const access = await getOrderAccess(user, id);
  if (access.status === "not_found") return errorResponse("Order not found", 404);
  if (access.status === "forbidden") return errorResponse("Forbidden", 403);

  const order = access.order;
  if (order.status !== "paused_pending_settlement") {
    return errorResponse("Order is not pending settlement", 409);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }
  const record = (body ?? {}) as Record<string, unknown>;
  const finalSpent = record.final_spent_cents;
  const rule = record.commission_rule === "pro_rata" ? "pro_rata" : "non_refundable_once_live";
  if (typeof finalSpent !== "number" || !Number.isInteger(finalSpent) || finalSpent < 0) {
    return errorResponse("final_spent_cents must be a non-negative integer", 422);
  }
  if (finalSpent > order.adSpendCents) {
    return errorResponse("final_spent_cents cannot exceed ad_spend_cents", 422);
  }

  const refundableAdSpend = Math.max(0, order.adSpendCents - finalSpent);
  const commissionRefund =
    rule === "pro_rata" && order.adSpendCents > 0
      ? Math.floor((refundableAdSpend * order.commissionCents) / order.adSpendCents)
      : 0;
  const totalRefund = refundableAdSpend + commissionRefund;
  const newStatus = totalRefund >= order.adSpendCents + (rule === "pro_rata" ? order.commissionCents : 0)
    ? "refunded"
    : "partially_refunded";

  const db = getWebhookDb();
  try {
    await db.transaction(async (tx) => {
      const [locked] = await tx
        .select()
        .from(orders)
        .where(eq(orders.id, id))
        .for("update");
      if (!locked) throw new Error("Order not found");
      if (locked.status !== "paused_pending_settlement") {
        throw new Error("Order is not pending settlement");
      }
      if (locked.refundedCents > 0) {
        throw new Error("Order already refunded");
      }
      const updated = await tx
        .update(orders)
        .set({
          status: newStatus,
          finalSpentCents: finalSpent,
          refundedCents: totalRefund,
        })
        .where(eq(orders.id, id))
        .returning({ id: orders.id });
      if (updated.length === 0) throw new Error("Update failed");
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Settlement failed";
    if (msg === "Order already refunded") return errorResponse("Order already refunded", 409);
    if (msg === "Order is not pending settlement") return errorResponse(msg, 409);
    return errorResponse(msg, 500);
  }

  await writeAuditLog({
    actorId: user.id,
    actorRole: user.role,
    action: "order.settle",
    targetType: "order",
    targetId: id,
    metadata: {
      final_spent_cents: finalSpent,
      commission_rule: rule,
      refundable_ad_spend: refundableAdSpend,
      commission_refund: commissionRefund,
      total_refund: totalRefund,
      new_status: newStatus,
    },
  });

  return jsonResponse(
    {
      id,
      status: newStatus,
      final_spent_cents: finalSpent,
      refunded_cents: totalRefund,
    },
    200,
  );
}