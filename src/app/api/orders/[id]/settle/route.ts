import { requireUserApi, hasStaffTask } from "@/lib/auth/session";
import { getOrderAccess } from "@/lib/api/orders-access";
import { settleOrderRefund } from "@/lib/settlement/refund";
import { errorResponse, jsonResponse } from "@/lib/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteContext): Promise<Response> {
  const auth = await requireUserApi();
  if (auth.response) return auth.response;
  const user = auth.user;
  if (!user) return errorResponse("Unauthorized", 401);

  // Settlement is a privileged financial action, never an order-owner action.
  if (user.role !== "owner" && user.role !== "admin") {
    if (user.role !== "staff" || !(await hasStaffTask(user, "settle_refunds"))) {
      return errorResponse("Forbidden", 403);
    }
  }

  const { id } = await params;
  const access = await getOrderAccess(user, id);
  if (access.status === "not_found") return errorResponse("Order not found", 404);
  if (access.status === "forbidden") return errorResponse("Forbidden", 403);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }
  const record = (body ?? {}) as Record<string, unknown>;
  const finalSpent = record.final_spent_cents;
  const rule = record.commission_rule === "pro_rata" ? "pro_rata" : "non_refundable_once_live";
  if (typeof finalSpent !== "number" || !Number.isSafeInteger(finalSpent) || finalSpent < 0) {
    return errorResponse("final_spent_cents must be a non-negative safe integer", 422);
  }
  if (
    record.commission_rule !== undefined &&
    record.commission_rule !== "pro_rata" &&
    record.commission_rule !== "non_refundable_once_live"
  ) {
    return errorResponse("Invalid commission_rule", 422);
  }

  try {
    const result = await settleOrderRefund({
      orderId: id,
      finalSpentCents: finalSpent,
      commissionRule: rule,
      actorId: user.id,
      actorRole: user.role,
    });
    return jsonResponse(result, 200);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Settlement failed";
    if (msg === "Order not found") return errorResponse(msg, 404);
    if (msg.includes("not pending settlement")) return errorResponse(msg, 409);
    if (msg.includes("exceed")) return errorResponse(msg, 422);
    console.error("POST /api/orders/[id]/settle failed", err);
    return errorResponse("Settlement failed", 500);
  }
}
