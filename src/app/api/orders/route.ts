import { eq } from "drizzle-orm";

import { requireUserApi } from "@/lib/auth/session";
import { getWebhookDb } from "@/lib/db/transaction-client";
import { auditLogs, orders, platformConfigs } from "@/lib/db/schema";
import { calculatePricing } from "@/lib/pricing";
import { assertResolvablePublicDestinationUrl } from "@/lib/security/destination";
import { verifyTurnstileToken } from "@/lib/security/turnstile";
import { ACTIVE_TERMS_VERSION, TERMS_ACCEPTANCE_ERROR } from "@/lib/terms";
import { createOrderSchema, listOrdersQuerySchema } from "@/lib/schemas/order";
import { errorResponse, jsonResponse } from "@/lib/api/http";
import { InvalidCursorError, listOrdersForUser } from "@/lib/api/orders-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  try {
    const auth = await requireUserApi();
    if (auth.response) return auth.response;
    const user = auth.user;
    if (!user) return errorResponse("Unauthorized", 401);

    const origin = request.headers.get("origin");
    if (!origin || origin !== new URL(request.url).origin) return errorResponse("Invalid request origin", 403);

    let body: unknown;
    try { body = await request.json(); } catch { return errorResponse("Invalid JSON body", 400); }
    if (!body || typeof body !== "object" || Array.isArray(body)) return errorResponse("Invalid order input", 400);
    const record = body as Record<string, unknown>;
    if (record.terms_accepted !== true || record.terms_version !== ACTIVE_TERMS_VERSION) {
      return jsonResponse(TERMS_ACCEPTANCE_ERROR, 400);
    }

    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) return errorResponse("Invalid order input", 422, parsed.error.issues);

    const forwardedIp = request.headers.get("cf-connecting-ip")
      ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
      ?? "unknown";
    if (!(await verifyTurnstileToken(record.turnstileToken, "campaign_publish", forwardedIp, new URL(request.url).hostname))) {
      return errorResponse("Security verification failed. Please complete the challenge again.", 403);
    }

    let destination: URL;
    try {
      destination = await assertResolvablePublicDestinationUrl(parsed.data.destination_url);
    } catch {
      return errorResponse("destination_url must be a public HTTPS URL", 400);
    }

    let pricing;
    try { pricing = calculatePricing(parsed.data.ad_spend_cents); }
    catch { return errorResponse("Invalid ad spend", 400); }

    const db = getWebhookDb();
    const result = await db.transaction(async (tx) => {
      const [platform] = await tx.select().from(platformConfigs)
        .where(eq(platformConfigs.platformKey, parsed.data.platform_key)).limit(1);
      if (!platform) return { kind: "platform_missing" as const };
      if (!platform.isActive) return { kind: "platform_inactive" as const };

      const acceptedAt = new Date();
      const [order] = await tx.insert(orders).values({
        userId: user.id,
        platformKey: platform.platformKey,
        assignedStaffId: null,
        destinationUrl: destination.href,
        targetingJson: parsed.data.targeting_json,
        creativeUrl: parsed.data.creative_url,
        adSpendCents: parsed.data.ad_spend_cents,
        commissionCents: pricing.platformFeeCents,
        gatewayFeeCents: 0,
        fxBufferCents: pricing.fxFeeCents,
        totalChargedCents: pricing.totalChargedCents,
        currency: "USD", // Campaign budgets and stored order totals are denominated in USD; checkout currency is selected server-side from registered country.
        termsAcceptedAt: acceptedAt,
        status: "pending_payment",
        finalSpentCents: null,
        refundedCents: 0,
      }).returning();
      if (!order) throw new Error("Order creation returned no row");

      await tx.insert(auditLogs).values({
        actorId: user.id,
        actorRoleSnapshot: user.role,
        targetType: "order",
        targetId: order.id,
        action: "terms_accepted",
        metadataJson: { termsVersion: ACTIVE_TERMS_VERSION, acceptedAt: acceptedAt.toISOString(), acceptancePoint: "campaign_submission", platformKey: platform.platformKey },
      });
      return { kind: "created" as const, order };
    });

    if (result.kind === "platform_missing") return errorResponse("Platform not found", 404);
    if (result.kind === "platform_inactive") return errorResponse("Platform is not active", 409);
    return jsonResponse(result.order, 201);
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
    const parsed = listOrdersQuerySchema.safeParse(Object.fromEntries(url.searchParams));
    if (!parsed.success) return errorResponse("Invalid query parameters", 422, parsed.error.issues);

    const result = await listOrdersForUser(user, parsed.data.limit, parsed.data.cursor);
    return jsonResponse({
      items: result.items,
      nextCursor: result.nextCursor,
      hasMore: result.hasMore,
      limit: parsed.data.limit,
    });
  } catch (error) {
    if (error instanceof InvalidCursorError) return errorResponse("Invalid pagination cursor", 400);
    console.error("GET /api/orders failed", error);
    return errorResponse("Internal server error", 500);
  }
}
