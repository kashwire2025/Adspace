import { and, eq, isNull } from "drizzle-orm";

import { requireUserApi } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { orders } from "@/lib/db/schema";
import { writeAuditLog } from "@/lib/admin/audit";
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

  const db = getDb();
  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order) return errorResponse("Order not found", 404);

  if (order.refundDisbursedAt) {
    return jsonResponse({ id, disbursed: true, idempotent: true }, 200);
  }
  if (
    (order.status !== "refunded" && order.status !== "partially_refunded") ||
    order.refundedCents <= 0
  ) {
    return errorResponse("Only a settled order with a positive refund can be marked disbursed", 409);
  }

  // Compare-and-set prevents two concurrent requests from recording different
  // gateway references for the same refund.
  const [updated] = await db
    .update(orders)
    .set({ refundDisbursedAt: new Date(), gatewayRefundRef: ref })
    .where(and(
      eq(orders.id, id),
      isNull(orders.refundDisbursedAt),
      eq(orders.status, order.status),
    ))
    .returning({ id: orders.id });

  if (!updated) {
    const [latest] = await db
      .select({ refundDisbursedAt: orders.refundDisbursedAt })
      .from(orders)
      .where(eq(orders.id, id))
      .limit(1);
    if (latest?.refundDisbursedAt) {
      return jsonResponse({ id, disbursed: true, idempotent: true }, 200);
    }
    return errorResponse("Order changed; refresh and retry", 409);
  }

  await writeAuditLog({
    actorId: user.id,
    actorRole: user.role,
    action: "refund_marked_disbursed",
    targetType: "order",
    targetId: id,
    metadata: { gatewayRefundRef: ref, note: typeof record.note === "string" ? record.note.slice(0, 500) : null },
  });

  // This records an externally completed refund; it does not call a payment
  // gateway or move money itself.
  return jsonResponse({ id, disbursed: true, recordedOnly: true }, 200);
}
