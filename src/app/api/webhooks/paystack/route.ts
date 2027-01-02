import { and, eq } from "drizzle-orm";

import { withWebhookDb } from "@/lib/db/transaction-client";
import { auditLogs, orders, paymentAttempts, payments, hostedAds, hostedAdPaymentAttempts } from "@/lib/db/schema";
import { getPaystackSecret, verifyPaystackTransaction, verifyPaystackWebhookSignature } from "@/lib/payments/paystack";
import { errorResponse, jsonResponse } from "@/lib/api/http";
import { PRICING_RATES } from "@/lib/pricing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PaystackEvent = {
  event?: string;
  data?: { reference?: string };
};

export async function POST(request: Request): Promise<Response> {
  const rawBody = await request.text();
  if (rawBody.length > 64 * 1024) return errorResponse("Webhook body too large", 413);

  const currentSignature = request.headers.get("paystack-signature");
  const legacySignature = request.headers.get("x-paystack-signature");
  const currentSigningSecret = process.env.PAYSTACK_WEBHOOK_SECRET?.trim();
  const legacyApiSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
  const signatureValid = currentSignature
    ? Boolean(currentSigningSecret && verifyPaystackWebhookSignature(rawBody, currentSignature, currentSigningSecret))
    : Boolean(legacySignature && legacyApiSecret && verifyPaystackWebhookSignature(rawBody, legacySignature, legacyApiSecret));
  if (!signatureValid) return errorResponse("Invalid Paystack webhook signature", 401);

  let event: PaystackEvent;
  try {
    event = JSON.parse(rawBody) as PaystackEvent;
  } catch {
    return errorResponse("Invalid webhook JSON", 400);
  }

  const reference = event.data?.reference;
  if (!reference || reference.length > 255) return errorResponse("Missing transaction reference", 400);

  if (event.event === "bank.transfer.rejected") {
    try {
      return await withWebhookDb(async (db) => {
      const [attempt] = await db.select({ id: paymentAttempts.id, orderId: paymentAttempts.orderId })
        .from(paymentAttempts).where(and(eq(paymentAttempts.providerRef, reference), eq(paymentAttempts.provider, "paystack"))).limit(1);
      if (!attempt) return jsonResponse({ received: true, ignored: true });
      const changed = await db.update(paymentAttempts).set({ status: "failed", updatedAt: new Date() })
        .where(and(eq(paymentAttempts.id, attempt.id), eq(paymentAttempts.status, "initialized"))).returning({ id: paymentAttempts.id });
      if (changed.length) {
        await db.insert(auditLogs).values({
          actorId: null, actorRoleSnapshot: "system", targetType: "order", targetId: attempt.orderId,
          action: "paystack_bank_transfer_rejected", metadataJson: { gateway_ref: reference },
        });
      }
      return jsonResponse({ received: true, rejected: changed.length > 0 });
      });
    } catch (error) {
      console.error("Paystack bank transfer rejection processing failed", error);
      return errorResponse("Paystack webhook processing failed", 500);
    }
  }

  if (event.event !== "charge.success") return jsonResponse({ received: true, ignored: true });

  try {
    // Never trust the webhook payload's amount, currency, or status. Verify
    // the reference directly against Paystack before updating local records.
    getPaystackSecret();
    const verified = await verifyPaystackTransaction(reference);
    if (verified.reference !== reference || verified.status !== "success") {
      return jsonResponse({ received: true, verified: false, ignored: true });
    }

    return await withWebhookDb(async (db) => {
    const [hostedAttempt] = await db.select().from(hostedAdPaymentAttempts)
      .where(eq(hostedAdPaymentAttempts.providerRef, reference)).limit(1);
    if (hostedAttempt) {
      const hostedOutcome = await db.transaction(async (tx) => {
        const [attempt] = await tx.select().from(hostedAdPaymentAttempts)
          .where(eq(hostedAdPaymentAttempts.id, hostedAttempt.id)).for("update").limit(1);
        if (!attempt || attempt.provider !== "paystack") return "missing" as const;
        if (attempt.status === "paid") return "duplicate" as const;
        if (attempt.status !== "initialized" && attempt.status !== "initializing") return "inactive" as const;
        if (verified.amount !== attempt.amountMinor || verified.currency !== attempt.currency) {
          await tx.update(hostedAdPaymentAttempts).set({ status: "failed", updatedAt: new Date() }).where(eq(hostedAdPaymentAttempts.id, attempt.id));
          return "mismatch" as const;
        }
        const [ad] = await tx.select().from(hostedAds).where(eq(hostedAds.id, attempt.hostedAdId)).for("update").limit(1);
        if (!ad || ad.status !== "pending_payment") return "inactive" as const;
        const now = new Date();
        const expiry = new Date(now.getTime() + ad.durationDays * 24 * 60 * 60 * 1000);
        const status = ad.moderationReason ? "pending_review" : "published";
        await tx.update(hostedAdPaymentAttempts).set({ status: "paid", updatedAt: now }).where(eq(hostedAdPaymentAttempts.id, attempt.id));
        await tx.update(hostedAds).set({
          status, paidAt: now,
          publishedAt: status === "published" ? now : null,
          expiresAt: status === "published" ? expiry : null,
          updatedAt: now,
        }).where(eq(hostedAds.id, ad.id));
        await tx.insert(auditLogs).values({
          actorId: null, actorRoleSnapshot: "system", targetType: "hosted_ad", targetId: ad.id,
          action: status === "published" ? "hosted_ad_payment_verified_and_published" : "hosted_ad_payment_verified_held_for_review",
          metadataJson: { gateway_ref: reference, amount: verified.amount, currency: verified.currency, expires_at: status === "published" ? expiry.toISOString() : null },
        });
        return status;
      });
      if (hostedOutcome === "missing") return errorResponse("Hosted ad payment attempt not found", 404);
      if (hostedOutcome === "mismatch") return errorResponse("Verified Paystack amount or currency does not match the hosted ad payment.", 409);
      return jsonResponse({ received: true, hosted_ad: true, published: hostedOutcome === "published", pending_review: hostedOutcome === "pending_review", duplicate: hostedOutcome === "duplicate" });
    }
    const outcome = await db.transaction(async (tx) => {
      const [attempt] = await tx.select().from(paymentAttempts)
        .where(eq(paymentAttempts.providerRef, reference))
        .for("update")
        .limit(1);
      if (!attempt || attempt.provider !== "paystack") {
        return { kind: "not_found" as const };
      }

      const [order] = await tx.select().from(orders)
        .where(eq(orders.id, attempt.orderId))
        .for("update")
        .limit(1);
      if (!order) return { kind: "not_found" as const };

      if (attempt.status === "paid") return { kind: "duplicate" as const, orderId: order.id };
      if (attempt.status !== "initialized" && attempt.status !== "initializing") return { kind: "inactive" as const };

      if (verified.amount !== attempt.amountMinor || verified.currency !== attempt.currency) {
        await tx.update(paymentAttempts).set({ status: "failed", updatedAt: new Date() })
          .where(eq(paymentAttempts.id, attempt.id));
        return {
          kind: "mismatch" as const,
          orderId: order.id,
          expectedAmount: attempt.amountMinor,
          receivedAmount: verified.amount,
          expectedCurrency: attempt.currency,
          receivedCurrency: verified.currency,
        };
      }

      if (order.status !== "pending_payment") return { kind: "inactive" as const };

      const inserted = await tx.insert(payments).values({
        orderId: order.id,
        gatewayRef: reference,
        amountPaidCents: verified.amount,
        currency: verified.currency,
        rawStatus: verified.status,
        webhookVerifiedAt: new Date(),
      }).onConflictDoNothing({ target: payments.gatewayRef }).returning({ id: payments.id });

      if (inserted.length === 0) {
        const [prior] = await tx.select({ id: payments.id, orderId: payments.orderId })
          .from(payments).where(eq(payments.gatewayRef, reference)).limit(1);
        if (prior?.orderId === order.id) return { kind: "duplicate" as const, orderId: order.id };
        return { kind: "mismatch" as const, orderId: order.id, expectedAmount: attempt.amountMinor, receivedAmount: verified.amount, expectedCurrency: attempt.currency, receivedCurrency: verified.currency };
      }

      await tx.update(paymentAttempts).set({ status: "paid", updatedAt: new Date() })
        .where(eq(paymentAttempts.id, attempt.id));
      const fxRate = Number(attempt.fxRate ?? "1");
      const fxFeeMinor = attempt.currency === "USD" ? 0 : Math.round(PRICING_RATES.fxFeeCents * fxRate);
      const platformFeeMinor = attempt.serviceAmountMinor - fxFeeMinor;
      const changed = await tx.update(orders).set({
        status: "paid",
        currency: attempt.currency,
        commissionCents: platformFeeMinor,
        fxBufferCents: fxFeeMinor,
        gatewayFeeCents: attempt.gatewayFeeMinor,
        totalChargedCents: attempt.amountMinor,
      })
        .where(and(eq(orders.id, order.id), eq(orders.status, "pending_payment")))
        .returning({ id: orders.id });
      if (changed.length !== 1) throw new Error("Order status changed during payment settlement.");

      await tx.insert(auditLogs).values({
        actorId: null,
        actorRoleSnapshot: "system",
        targetType: "order",
        targetId: order.id,
        action: "paystack_payment_verified",
        metadataJson: { gateway_ref: reference, payment_attempt_id: attempt.id, amount: verified.amount, currency: verified.currency },
      });
      return { kind: "paid" as const, orderId: order.id };
    });

    if (outcome.kind === "not_found") return errorResponse("Payment attempt not found", 404);
    if (outcome.kind === "mismatch") {
      await db.insert(auditLogs).values({
        actorId: null,
        actorRoleSnapshot: "system",
        targetType: "order",
        targetId: outcome.orderId,
        action: "paystack_amount_mismatch",
        metadataJson: {
          gateway_ref: reference,
          expected_amount: outcome.expectedAmount,
          received_amount: outcome.receivedAmount,
          expected_currency: outcome.expectedCurrency,
          received_currency: outcome.receivedCurrency,
        },
      });
      return errorResponse("Verified Paystack amount or currency does not match the locked payment attempt.", 409);
    }
    if (outcome.kind === "inactive") return jsonResponse({ received: true, ignored: true });
    return jsonResponse({ received: true, paid: outcome.kind === "paid", duplicate: outcome.kind === "duplicate" });
    });
  } catch (error) {
    console.error("POST /api/webhooks/paystack failed", error);
    return errorResponse("Paystack webhook processing failed", 500);
  }
}
