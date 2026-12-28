import { eq } from "drizzle-orm";

import { requireUserApi } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { orders } from "@/lib/db/schema";
import { canCloneOrder, isUuid } from "@/lib/api/orders-access";
import {
  calculatePricing,
  MIN_AD_SPEND_CENTS,
} from "@/lib/pricing";
import { errorResponse, jsonResponse } from "@/lib/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

/**
 * Creates a fresh, unpublished draft that clones the targeting/creative/destination
 * of an order the caller may clone. Prices are recomputed server-side; the
 * request body is intentionally not trusted for any monetary value.
 */
export async function POST(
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

    const [source] = await getDb()
      .select()
      .from(orders)
      .where(eq(orders.id, id))
      .limit(1);

    if (!source) {
      return errorResponse("Order not found", 404);
    }

    if (!(await canCloneOrder(user, source))) {
      return errorResponse("Forbidden", 403);
    }

    if (source.adSpendCents < MIN_AD_SPEND_CENTS) {
      return errorResponse(
        "Ad spend is below the $50.00 minimum",
        422,
      );
    }

    const pricing = calculatePricing(source.adSpendCents);

    const [created] = await getDb()
      .insert(orders)
      .values({
        userId: user.id,
        platformKey: source.platformKey,
        assignedStaffId: null,
        destinationUrl: source.destinationUrl,
        targetingJson: source.targetingJson,
        creativeUrl: source.creativeUrl,
        adSpendCents: source.adSpendCents,
        commissionCents: pricing.platformFeeCents,
        gatewayFeeCents: pricing.gatewayFeeCents,
        fxBufferCents: pricing.fxFeeCents,
        totalChargedCents: pricing.totalChargedCents,
        currency: source.currency,
        termsAcceptedAt: new Date(),
        status: "draft",
        finalSpentCents: null,
        refundedCents: 0,
      })
      .returning();

    if (!created) {
      return errorResponse("Order duplication failed", 500);
    }

    return jsonResponse(created, 201);
  } catch (error) {
    console.error("POST /api/orders/[id]/duplicate failed", error);
    return errorResponse("Internal server error", 500);
  }
}