import { eq } from "drizzle-orm";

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
  const db = getDb();
  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order) return errorResponse("Order not found", 404);

  let body: unknown;
  try { body = await request.json(); } catch { return errorResponse("Invalid JSON body", 400); }
  const record = (body ?? {}) as Record<string, unknown>;
  const ref = typeof record.gatewayRefundRef === "string" ? record.gatewayRefundRef.trim() : "";
  if (!ref) return errorResponse("gatewayRefundRef required", 422);

  // idempotent: if already disbursed, return success
  if (order.refundDisbursedAt) {
    return jsonResponse({ id, disbursed: true, idempotent: true }, 200);
  }

  await db.update(orders).set({ refundDisbursedAt: new Date(), gatewayRefundRef: ref }).where(eq(orders.id, id));
  await writeAuditLog({
    actorId: user.id,
    actorRole: user.role,
    action: "refund_marked_disbursed",
    targetType: "order",
    targetId: id,
    metadata: { gatewayRefundRef: ref, note: record.note ?? null },
  });
  return jsonResponse({ id, disbursed: true }, 200);
}
