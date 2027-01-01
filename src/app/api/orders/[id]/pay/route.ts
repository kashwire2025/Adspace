import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { requireUserApi } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { orders, paymentAttempts } from "@/lib/db/schema";
import { errorResponse, jsonResponse } from "@/lib/api/http";
import {
  calculatePaystackCustomerFee,
  createPaystackTransferCharge,
  getUsdToNgnRate,
  initializePaystackTransaction,
  makePaystackReference,
  type PaystackCurrency,
  type PaystackMethod,
} from "@/lib/payments/paystack";
import { PRICING_RATES } from "@/lib/pricing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const inputSchema = z.object({
  method: z.enum(["card", "bank_transfer", "ussd"]),
  idempotency_key: z.string().uuid(),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteContext): Promise<Response> {
  const auth = await requireUserApi();
  if (auth.response) return auth.response;
  const user = auth.user;
  if (!user) return errorResponse("Unauthorized", 401);

  const { id: orderId } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }
  const parsed = inputSchema.safeParse(body);
  if (!parsed.success) return errorResponse("Invalid payment selection", 422, parsed.error.issues);

  const { method, idempotency_key: idempotencyKey } = parsed.data;
  // The registered account country is authoritative; never trust a currency
  // supplied by the browser or infer country from the request IP.
  const currency: PaystackCurrency = user.country?.trim().toLowerCase() === "nigeria" ? "NGN" : "USD";
  if (method !== "card" && currency !== "NGN") {
    return errorResponse("Bank transfer and USSD checkout are currently available only for NGN payments.", 422);
  }

  const db = getDb();
  const [order] = await db.select().from(orders)
    .where(and(eq(orders.id, orderId), eq(orders.userId, user.id)))
    .limit(1);
  if (!order) return errorResponse("Order not found", 404);
  if (order.status !== "pending_payment") return errorResponse("This order is not awaiting payment.", 409);

  const [existing] = await db.select().from(paymentAttempts)
    .where(eq(paymentAttempts.idempotencyKey, idempotencyKey)).limit(1);
  const formatAttemptQuote = (attempt: typeof paymentAttempts.$inferSelect) => {
    const lockedRate = Number(attempt.fxRate ?? "1");
    const fxFee = attempt.currency === "USD" ? 0 : Math.round(PRICING_RATES.fxFeeCents * lockedRate);
    return {
      authorization_url: attempt.checkoutUrl || undefined,
      transfer: attempt.transferDetails ?? undefined,
      reference: attempt.providerRef,
      amount: attempt.amountMinor,
      currency: attempt.currency,
      method: attempt.method,
      gateway_fee: attempt.gatewayFeeMinor,
      service_fee: attempt.serviceAmountMinor,
      platform_fee: attempt.serviceAmountMinor - fxFee,
      fx_fee: fxFee,
      fx_rate: lockedRate,
      fx_rate_source: attempt.fxRateSource,
      fx_quoted_at: attempt.fxQuotedAt?.toISOString() ?? null,
      reused: true,
    };
  };

  if (existing) {
    if (existing.orderId !== order.id || existing.method !== method || existing.currency !== currency) {
      return errorResponse("This idempotency key was already used for a different payment selection.", 409);
    }
    if (existing.method === "bank_transfer" && existing.expiresAt && existing.expiresAt <= new Date() && existing.status === "initialized") {
      await db.update(paymentAttempts).set({ status: "expired", updatedAt: new Date() }).where(eq(paymentAttempts.id, existing.id));
      return errorResponse("This transfer account has expired. Start a new payment attempt.", 409);
    }
    if (existing.status === "initialized" && (existing.method === "bank_transfer" ? Boolean(existing.transferDetails) : Boolean(existing.checkoutUrl))) {
      return jsonResponse(formatAttemptQuote(existing));
    }
    return errorResponse("A payment attempt with this key is already being processed or has failed. Create a new attempt.", 409);
  }

  // Do not create a second live checkout for the same order. A customer could
  // otherwise complete two separate Paystack sessions and be charged twice.
  const [activeAttempt] = await db.select().from(paymentAttempts)
    .where(and(eq(paymentAttempts.orderId, order.id), inArray(paymentAttempts.status, ["initializing", "initialized"])))
    .orderBy(desc(paymentAttempts.createdAt))
    .limit(1);
  if (activeAttempt?.method === "bank_transfer" && activeAttempt.expiresAt && activeAttempt.expiresAt <= new Date()) {
    await db.update(paymentAttempts).set({ status: "expired", updatedAt: new Date() }).where(eq(paymentAttempts.id, activeAttempt.id));
  } else if (activeAttempt) {
    if (activeAttempt.status === "initialized" && (activeAttempt.method === "bank_transfer" ? Boolean(activeAttempt.transferDetails) : Boolean(activeAttempt.checkoutUrl))) {
      return jsonResponse(formatAttemptQuote(activeAttempt));
    }
    return errorResponse("A payment session is already being prepared for this order. Please retry shortly.", 409);
  }

  let attemptId: string | null = null;
  try {
    const appBaseUrl = process.env.APP_BASE_URL?.trim();
    if (!appBaseUrl) throw new Error("APP_BASE_URL is required for Paystack callbacks.");
    const base = new URL(appBaseUrl);
    if (base.protocol !== "https:") throw new Error("APP_BASE_URL must use HTTPS.");

    let fxRate = 1;
    let fxQuotedAt: Date | null = null;
    let fxRateSource = "USD identity rate";
    if (currency === "NGN") {
      const quote = await getUsdToNgnRate();
      fxRate = quote.rate;
      fxQuotedAt = quote.quotedAt;
      fxRateSource = quote.source;
    }

    // order totals are stored in USD minor units; the FX quote is server-side
    // and persisted with this attempt so later verification uses the locked amount.
    const platformFeeMinor = currency === "USD"
      ? order.commissionCents
      : Math.round(order.commissionCents * fxRate);
    const fxFeeMinor = currency === "USD" ? 0 : Math.round(PRICING_RATES.fxFeeCents * fxRate);
    const serviceAmountMinor = platformFeeMinor + fxFeeMinor;
    const gatewayFeeMinor = calculatePaystackCustomerFee(serviceAmountMinor, method as PaystackMethod, currency as PaystackCurrency);
    const amountMinor = serviceAmountMinor + gatewayFeeMinor;
    if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) throw new Error("Calculated payment amount is invalid.");

    attemptId = crypto.randomUUID();
    const reference = makePaystackReference();
    await db.insert(paymentAttempts).values({
      id: attemptId,
      orderId: order.id,
      provider: "paystack",
      method,
      providerRef: reference,
      idempotencyKey,
      currency,
      amountMinor,
      serviceAmountMinor,
      gatewayFeeMinor,
      fxRate: String(fxRate),
      fxRateSource,
      fxQuotedAt,
      status: "initializing",
      checkoutUrl: "",
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    });

    if (method === "bank_transfer") {
      const charge = await createPaystackTransferCharge({ email: user.email, amountMinor, reference, orderId: order.id, attemptId });
      await db.update(paymentAttempts).set({
        checkoutUrl: "",
        transferDetails: charge.transfer,
        status: "initialized",
        expiresAt: new Date(charge.transfer.expiresAt),
        updatedAt: new Date(),
      }).where(eq(paymentAttempts.id, attemptId));
      return jsonResponse({
        transfer: charge.transfer,
        reference: charge.reference,
        amount: amountMinor,
        currency,
        method,
        gateway_fee: gatewayFeeMinor,
        service_fee: serviceAmountMinor,
        platform_fee: platformFeeMinor,
        fx_fee: fxFeeMinor,
        fx_rate: fxRate,
        fx_rate_source: fxRateSource,
        fx_quoted_at: fxQuotedAt?.toISOString() ?? null,
      }, 201);
    }

    const checkout = await initializePaystackTransaction({
      email: user.email,
      amountMinor,
      currency,
      reference,
      callbackUrl: new URL(`/campaigns/${order.id}?payment=paystack`, base).toString(),
      method,
      orderId: order.id,
      attemptId,
    });

    await db.update(paymentAttempts).set({
      checkoutUrl: checkout.authorizationUrl,
      status: "initialized",
      updatedAt: new Date(),
    }).where(eq(paymentAttempts.id, attemptId));

    return jsonResponse({
      authorization_url: checkout.authorizationUrl,
      reference: checkout.reference,
      amount: amountMinor,
      currency,
      method,
      gateway_fee: gatewayFeeMinor,
      service_fee: serviceAmountMinor,
      platform_fee: platformFeeMinor,
      fx_fee: fxFeeMinor,
      fx_rate: fxRate,
      fx_rate_source: fxRateSource,
      fx_quoted_at: fxQuotedAt?.toISOString() ?? null,
    }, 201);
  } catch (error) {
    if (attemptId) {
      await db.update(paymentAttempts).set({ status: "failed", updatedAt: new Date() })
        .where(eq(paymentAttempts.id, attemptId)).catch((updateError) => console.error("Could not mark failed Paystack attempt", updateError));
    }
    console.error("POST /api/orders/[id]/pay failed", error);
    const message = error instanceof Error ? error.message : "Payment initialization failed.";
    if (/Missing required payment fee configuration|Paystack is not configured|APP_BASE_URL|FX rate/i.test(message)) {
      return errorResponse(message, 503);
    }
    return errorResponse("Payment could not be initialized. No payment was confirmed.", 502);
  }
}
