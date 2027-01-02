import { eq } from "drizzle-orm";

import { requireUserApi } from "@/lib/auth/session";
import { withWebhookDb } from "@/lib/db/transaction-client";
import { auditLogs, orders } from "@/lib/db/schema";
import { errorResponse, jsonResponse } from "@/lib/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteContext): Promise<Response> {
  const auth = await requireUserApi();
  if (auth.response) return auth.response;
  const user = auth.user;
  if (!user || user.role !== "owner") return errorResponse("Forbidden", 403);

  const { id } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  const record = (body ?? {}) as Record<string, unknown>;
  const ref = typeof record.gatewayRefundRef === "string" ? record.gatewayRefundRef.trim() : "";
  if (!ref || ref.length > 200) return errorResponse("A valid gatewayRefundRef is required", 422);

  const note = typeof record.note === "string" ? record.note.slice(0, 500) : null;

  try {
    const result = await withWebhookDb((db) => db.transaction(async (tx) => {
      const [order] = await tx
        .select()
        .from(orders)
        .where(eq(orders.id, id))
        .for("update");

      if (!order) return { status: "not_found" as const };
      if (order.refundDisbursedAt) {
        return { status: "already_disbursed" as const };
      }
      if (
        (order.status !== "refunded" && order.status !== "partially_refunded") ||
        (order.refundedCents ?? 0) <= 0
      ) {
        return { status: "not_settled" as const };
      }

      const now = new Date();
      const [updated] = await tx
        .update(orders)
        .set({ refundDisbursedAt: now, gatewayRefundRef: ref })
        .where(eq(orders.id, id))
        .returning({ id: orders.id });

      if (!updated) throw new Error("Refund disbursement update failed");

      // The financial record and its audit trail commit or roll back together.
      await tx.insert(auditLogs).values({
        actorId: user.id,
        actorRoleSnapshot: user.role,
        targetType: "order",
        targetId: id,
        action: "refund_marked_disbursed",
        metadataJson: { gatewayRefundRef: ref, note },
      });

      return { status: "recorded" as const };
    }));

    if (result.status === "not_found") return errorResponse("Order not found", 404);
    if (result.status === "not_settled") {
      return errorResponse("Only a settled order with a positive refund can be marked disbursed", 409);
    }
    if (result.status === "already_disbursed") {
      return jsonResponse({ id, disbursed: true, idempotent: true }, 200);
    }

    // This records an externally completed refund; it does not call a payment
    // gateway or move money itself.
    return jsonResponse({ id, disbursed: true, recordedOnly: true }, 200);
  } catch (error) {
    console.error("POST /api/orders/[id]/disburse failed", error);
    return errorResponse("Unable to record refund disbursement", 500);
  }
}
