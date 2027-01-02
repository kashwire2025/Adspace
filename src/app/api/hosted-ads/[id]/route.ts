import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { requireUserApi } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { auditLogs, hostedAds, hostedAdPaymentAttempts } from "@/lib/db/schema";
import { errorResponse, jsonResponse } from "@/lib/api/http";
import { HOSTED_AD_CATEGORIES, calculateHostedAdPrice } from "@/lib/hosted-ads/pricing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  duration_days: z.number().int().min(1).max(365),
  categories: z.array(z.string()).min(1).max(5).refine((items) => new Set(items).size === items.length && items.every((id) => HOSTED_AD_CATEGORIES.some((category) => category.id === id))),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const auth = await requireUserApi();
  if (auth.response) return auth.response;
  if (!auth.user) return errorResponse("Unauthorized", 401);
  if (request.headers.get("origin") !== new URL(request.url).origin) return errorResponse("Invalid request origin", 403);
  const { id } = await context.params;
  let raw: unknown;
  try { raw = await request.json(); } catch { return errorResponse("Invalid JSON body", 400); }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return errorResponse("Invalid campaign amount adjustment", 422);
  const db = getDb();
  const [ad] = await db.select().from(hostedAds).where(and(eq(hostedAds.id, id), eq(hostedAds.advertiserId, auth.user.id))).limit(1);
  if (!ad) return errorResponse("Hosted ad not found", 404);
  if (ad.status !== "pending_payment" || !ad.packageTier || !["standard", "premium"].includes(ad.packageTier)) {
    return errorResponse("Only unpaid hosted ads can be adjusted.", 409);
  }
  const attempts = await db.select({ status: hostedAdPaymentAttempts.status }).from(hostedAdPaymentAttempts).where(eq(hostedAdPaymentAttempts.hostedAdId, id));
  if (attempts.some((attempt) => attempt.status !== "failed")) {
    return errorResponse("The previous payment outcome is not confirmed as failed. Verify it before changing the amount or starting another payment.", 409);
  }
  const quote = calculateHostedAdPrice(ad.packageTier as "standard" | "premium", parsed.data.duration_days, parsed.data.categories.length);
  const [updated] = await db.update(hostedAds).set({
    durationDays: parsed.data.duration_days,
    categories: parsed.data.categories,
    priceCents: quote.totalPriceCents,
    updatedAt: new Date(),
  }).where(and(eq(hostedAds.id, id), eq(hostedAds.advertiserId, auth.user.id), eq(hostedAds.status, "pending_payment"))).returning({ id: hostedAds.id, durationDays: hostedAds.durationDays, categories: hostedAds.categories, priceCents: hostedAds.priceCents, currency: hostedAds.currency });
  if (!updated) return errorResponse("The ad changed while you were editing it. Refresh and try again.", 409);
  await db.insert(auditLogs).values({
    actorId: auth.user.id, actorRoleSnapshot: auth.user.role, targetType: "hosted_ad", targetId: id,
    action: "hosted_ad_amount_adjusted",
    metadataJson: { previous_duration_days: ad.durationDays, new_duration_days: updated.durationDays, previous_categories: ad.categories, new_categories: updated.categories, previous_price_cents: ad.priceCents, new_price_cents: updated.priceCents },
  });
  return jsonResponse({ updated: true, ad: updated });
}
