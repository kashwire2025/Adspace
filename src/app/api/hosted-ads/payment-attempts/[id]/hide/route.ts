import { and, eq } from "drizzle-orm";
import { requireUserApi } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { hostedAds, hostedAdPaymentAttempts } from "@/lib/db/schema";
import { errorResponse, jsonResponse } from "@/lib/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const auth = await requireUserApi();
  if (auth.response) return auth.response;
  if (!auth.user) return errorResponse("Unauthorized", 401);
  if (request.headers.get("origin") !== new URL(request.url).origin) return errorResponse("Invalid request origin", 403);
  const { id } = await context.params;
  const db = getDb();
  const [attempt] = await db.select({ id: hostedAdPaymentAttempts.id, status: hostedAdPaymentAttempts.status })
    .from(hostedAdPaymentAttempts).innerJoin(hostedAds, eq(hostedAdPaymentAttempts.hostedAdId, hostedAds.id))
    .where(and(eq(hostedAdPaymentAttempts.id, id), eq(hostedAds.advertiserId, auth.user.id))).limit(1);
  if (!attempt) return errorResponse("Payment attempt not found", 404);
  if (attempt.status !== "failed") return errorResponse("Only confirmed failed payment attempts can be hidden.", 409);
  const changed = await db.update(hostedAdPaymentAttempts).set({ hiddenFromAdvertiser: true, updatedAt: new Date() })
    .where(and(eq(hostedAdPaymentAttempts.id, id), eq(hostedAdPaymentAttempts.status, "failed"))).returning({ id: hostedAdPaymentAttempts.id });
  if (!changed.length) return errorResponse("Payment status changed. Refresh the page and verify the result.", 409);
  return jsonResponse({ hidden: true });
}
