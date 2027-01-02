import { and, eq, inArray, desc } from "drizzle-orm";
import { z } from "zod";
import { requireUserApi } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { hostedAds, hostedAdPaymentAttempts } from "@/lib/db/schema";
import { errorResponse, jsonResponse } from "@/lib/api/http";
import { calculatePaystackCustomerFee, initializePaystackTransaction, makePaystackReference } from "@/lib/payments/paystack";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({ method: z.literal("card"), idempotency_key: z.string().uuid() });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const auth = await requireUserApi();
  if (auth.response) return auth.response;
  if (!auth.user) return errorResponse("Unauthorized", 401);
  if (request.headers.get("origin") !== new URL(request.url).origin) return errorResponse("Invalid request origin", 403);
  const { id } = await context.params;
  let body: unknown;
  try { body = await request.json(); } catch { return errorResponse("Invalid JSON body", 400); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return errorResponse("Invalid payment selection", 422);
  const db = getDb();
  const [ad] = await db.select().from(hostedAds).where(and(eq(hostedAds.id, id), eq(hostedAds.advertiserId, auth.user.id))).limit(1);
  if (!ad) return errorResponse("Hosted ad order not found.", 404);
  if (ad.status !== "pending_payment") return errorResponse("This hosted ad is not awaiting payment.", 409);
  const [prior] = await db.select().from(hostedAdPaymentAttempts).where(eq(hostedAdPaymentAttempts.idempotencyKey, parsed.data.idempotency_key)).limit(1);
  if (prior) {
    if (prior.hostedAdId !== ad.id) return errorResponse("Idempotency key belongs to another order.", 409);
    if (prior.status === "initialized" && prior.checkoutUrl) return jsonResponse({ authorization_url: prior.checkoutUrl, reference: prior.providerRef, amount: prior.amountMinor, currency: prior.currency, package_cost: ad.priceCents, gateway_fee: prior.gatewayFeeMinor, reused: true });
    return errorResponse("This payment attempt cannot be reused.", 409);
  }
  const [activeAttempt] = await db.select().from(hostedAdPaymentAttempts)
    .where(and(eq(hostedAdPaymentAttempts.hostedAdId, ad.id), inArray(hostedAdPaymentAttempts.status, ["initializing", "initialized"])))
    .orderBy(desc(hostedAdPaymentAttempts.createdAt)).limit(1);
  if (activeAttempt?.status === "initialized" && activeAttempt.checkoutUrl) {
    return jsonResponse({ authorization_url: activeAttempt.checkoutUrl, reference: activeAttempt.providerRef, amount: activeAttempt.amountMinor, currency: activeAttempt.currency, package_cost: ad.priceCents, gateway_fee: activeAttempt.gatewayFeeMinor, reused: true });
  }
  if (activeAttempt) return errorResponse("A payment session is already being prepared for this ad. Please wait for it to finish before retrying.", 409);
  let attemptId: string | null = null;
  try {
    const base = process.env.APP_BASE_URL?.trim() || new URL(request.url).origin;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" || baseUrl.username || baseUrl.password) throw new Error("APP_BASE_URL must be configured with HTTPS.");
    const gatewayFee = calculatePaystackCustomerFee(ad.priceCents, "card", "USD");
    const amount = ad.priceCents + gatewayFee;
    const reference = makePaystackReference();
    attemptId = crypto.randomUUID();
    await db.insert(hostedAdPaymentAttempts).values({
      id: attemptId, hostedAdId: ad.id, provider: "paystack", providerRef: reference,
      idempotencyKey: parsed.data.idempotency_key, method: "card", currency: "USD",
      amountMinor: amount, gatewayFeeMinor: gatewayFee, status: "initializing",
    });
    const checkout = await initializePaystackTransaction({
      email: auth.user.email, amountMinor: amount, currency: "USD", reference,
      callbackUrl: new URL(`/ads/${ad.id}/checkout?payment=paystack`, baseUrl.origin).toString(),
      method: "card", orderId: ad.id, attemptId,
    });
    await db.update(hostedAdPaymentAttempts).set({ checkoutUrl: checkout.authorizationUrl, status: "initialized", updatedAt: new Date() }).where(eq(hostedAdPaymentAttempts.id, attemptId));
    return jsonResponse({ authorization_url: checkout.authorizationUrl, reference, amount, currency: "USD", package_cost: ad.priceCents, gateway_fee: gatewayFee }, 201);
  } catch (error) {
    if (attemptId) await db.update(hostedAdPaymentAttempts).set({ status: "failed", updatedAt: new Date() }).where(eq(hostedAdPaymentAttempts.id, attemptId)).catch(() => undefined);
    console.error("Hosted ad Paystack initialization failed", error);
    const message = error instanceof Error ? error.message : "Payment initialization failed.";
    if (/PAYSTACK|APP_BASE_URL|fee configuration/i.test(message)) return errorResponse(message, 503);
    return errorResponse("Payment could not be initialized.", 502);
  }
}
