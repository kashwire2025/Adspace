import { eq } from "drizzle-orm";

import { requireUserApi } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { orders, platformConfigs } from "@/lib/db/schema";
import { calculatePricing } from "@/lib/pricing";
import { assertResolvablePublicDestinationUrl } from "@/lib/security/destination";
import { createOrderSchema, listOrdersQuerySchema } from "@/lib/schemas/order";
import { errorResponse, jsonResponse } from "@/lib/api/http";
import {
  InvalidCursorError,
  listOrdersForUser,
} from "@/lib/api/orders-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  try {
    const auth = await requireUserApi();
    if (auth.response) return auth.response;
    const user = auth.user;
    if (!user) return errorResponse("Unauthorized", 401);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse("Invalid JSON body", 400);
    }

    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse("Invalid order input", 422, parsed.error.issues);
    }

    let destination: URL;
    try {
      destination = await assertResolvablePublicDestinationUrl(
        parsed.data.destination_url,
      );
    } catch {
      return errorResponse(
        "destination_url must be a public HTTPS URL",
        400,
      );
    }

    const db = getDb();
    const [platform] = await db
      .select()
      .from(platformConfigs)
      .where(eq(platformConfigs.platformKey, parsed.data.platform_key))
      .limit(1);

    if (!platform) {
      return errorResponse("Platform not found", 404);
    }

    if (!platform.isActive) {
      return errorResponse("Platform is not active", 409);
    }

    let pricing;
    try {
      pricing = calculatePricing(parsed.data.ad_spend_cents);
    } catch {
      return errorResponse("Invalid ad spend", 400);
    }

    const [order] = await db
      .insert(orders)
      .values({
        userId: user.id,
        platformKey: platform.platformKey,
        assignedStaffId: null,
        destinationUrl: destination.href,
        targetingJson: parsed.data.targeting_json,
        creativeUrl: parsed.data.creative_url,
        adSpendCents: parsed.data.ad_spend_cents,
        commissionCents: pricing.commissionCents,
        gatewayFeeCents: pricing.gatewayFeeCents,
        fxBufferCents: pricing.fxBufferCents,
        totalChargedCents: pricing.totalChargedCents,
        currency: parsed.data.currency,
        termsAcceptedAt: new Date(),
        status: "pending_payment",
        finalSpentCents: null,
        refundedCents: 0,
      })
      .returning();

    if (!order) {
      return errorResponse("Order creation failed", 500);
    }

    return jsonResponse(order, 201);
  } catch (error) {
    console.error("POST /api/orders failed", error);
    return errorResponse("Internal server error", 500);
  }
}

export async function GET(request: Request): Promise<Response> {
  try {
    const auth = await requireUserApi();
    if (auth.response) return auth.response;
    const user = auth.user;
    if (!user) return errorResponse("Unauthorized", 401);

    const url = new URL(request.url);
    const parsed = listOrdersQuerySchema.safeParse(
      Object.fromEntries(url.searchParams),
    );
    if (!parsed.success) {
      return errorResponse(
        "Invalid query parameters",
        422,
        parsed.error.issues,
      );
    }

    const result = await listOrdersForUser(
      user,
      parsed.data.limit,
      parsed.data.cursor,
    );

    return jsonResponse({
      items: result.items,
      nextCursor: result.nextCursor,
      hasMore: result.hasMore,
      limit: parsed.data.limit,
    });
  } catch (error) {
    if (error instanceof InvalidCursorError) {
      return errorResponse("Invalid pagination cursor", 400);
    }
    console.error("GET /api/orders failed", error);
    return errorResponse("Internal server error", 500);
  }
}