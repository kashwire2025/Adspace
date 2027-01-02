import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { requireUserApi } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { auditLogs, orders, paymentAttempts } from "@/lib/db/schema";
import { calculatePricing } from "@/lib/pricing";
import {
  getOrderAccess,
  isUuid,
} from "@/lib/api/orders-access";
import { errorResponse, jsonResponse } from "@/lib/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(
  _request: Request,
  { params }: RouteContext,
): Promise<Response> {
  try {
    const auth = await requireUserApi();
    if (auth.response) return auth.response;
    const user = auth.user;
    if (!user) return errorResponse("Unauthorized", 401);

    const { id } = await params;
    if (!isUuid(id)) {
      return errorResponse("Order not found", 404);
    }

    const result = await getOrderAccess(user, id);
    if (result.status === "not_found") {
      return errorResponse("Order not found", 404);
    }
    if (result.status === "forbidden") {
      return errorResponse("Forbidden", 403);
    }

    return jsonResponse(result.order);
  } catch (error) {
    console.error("GET /api/orders/[id] failed", error);
    return errorResponse("Internal server error", 500);
  }
}

const amountAdjustmentSchema = z.object({
  ad_spend_cents: z.number().int().min(5_000).max(1_000_000_000),
});

export async function PATCH(request: Request, { params }: RouteContext): Promise<Response> {
  try {
    const auth = await requireUserApi();
    if (auth.response) return auth.response;
    const user = auth.user;
    if (!user) return errorResponse("Unauthorized", 401);
    if (request.headers.get("origin") !== new URL(request.url).origin) return errorResponse("Invalid request origin", 403);
    const { id } = await params;
    if (!isUuid(id)) return errorResponse("Order not found", 404);
    let raw: unknown;
    try { raw = await request.json(); } catch { return errorResponse("Invalid JSON body", 400); }
    const parsed = amountAdjustmentSchema.safeParse(raw);
    if (!parsed.success) return errorResponse("Enter a valid advertising budget of at least US$50.", 422, parsed.error.issues);

    const db = getDb();
    const [order] = await db.select().from(orders).where(and(eq(orders.id, id), eq(orders.userId, user.id))).limit(1);
    if (!order) return errorResponse("Order not found", 404);
    if (order.status !== "pending_payment") return errorResponse("Only unpaid campaigns can be adjusted.", 409);
    const attempts = await db.select({ status: paymentAttempts.status }).from(paymentAttempts).where(eq(paymentAttempts.orderId, id));
    if (attempts.some((attempt) => attempt.status !== "failed")) {
      return errorResponse("The previous payment outcome is not confirmed as failed. Verify it before changing the campaign amount or starting another payment.", 409);
    }
    const pricing = calculatePricing(parsed.data.ad_spend_cents);
    const [updated] = await db.update(orders).set({
      adSpendCents: parsed.data.ad_spend_cents,
      commissionCents: pricing.platformFeeCents,
      gatewayFeeCents: 0,
      fxBufferCents: 0,
      totalChargedCents: pricing.totalChargedCents,
      updatedAt: new Date(),
    }).where(and(eq(orders.id, id), eq(orders.userId, user.id), eq(orders.status, "pending_payment"))).returning({
      id: orders.id, adSpendCents: orders.adSpendCents, commissionCents: orders.commissionCents,
      totalChargedCents: orders.totalChargedCents, currency: orders.currency,
    });
    if (!updated) return errorResponse("The campaign changed while you were editing it. Refresh and try again.", 409);
    await db.insert(auditLogs).values({
      actorId: user.id, actorRoleSnapshot: user.role, targetType: "order", targetId: id,
      action: "campaign_budget_adjusted",
      metadataJson: { previous_ad_spend_cents: order.adSpendCents, new_ad_spend_cents: updated.adSpendCents, previous_service_fee_cents: order.commissionCents, new_service_fee_cents: updated.commissionCents },
    });
    return jsonResponse({ updated: true, order: updated });
  } catch (error) {
    console.error("PATCH /api/orders/[id] failed", error);
    return errorResponse("Could not update campaign amount.", 500);
  }
}
