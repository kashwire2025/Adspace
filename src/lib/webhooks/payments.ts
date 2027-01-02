import { createHmac, timingSafeEqual } from "node:crypto";

import { and, eq, gte } from "drizzle-orm";

import { withWebhookDb } from "../db/transaction-client";
import { auditLogs, orders, payments } from "../db/schema";
import type { PaymentWebhookPayload } from "../schemas/order";

export type PaymentWebhookResult = {
  success: true;
  orderId: string;
  duplicate: boolean;
  paid: boolean;
  ignored: boolean;
};

export class WebhookHttpError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "WebhookHttpError";
    this.status = status;
  }
}

const SUCCESSFUL_STATUSES = new Set([
  "success",
  "succeeded",
  "successful",
  "captured",
  "paid",
  "approved",
  "completed",
  "settled",
]);

export function isSuccessfulPaymentStatus(status: string): boolean {
  return SUCCESSFUL_STATUSES.has(status.trim().toLowerCase());
}

export function verifyPaymentSignature(
  rawBody: string,
  signature: string,
  secret: string,
): boolean {
  const expected = createHmac("sha512", secret).update(rawBody).digest();
  const candidate = signature.trim().replace(/^(sha512|v1)=/i, "");

  let provided: Buffer;
  if (/^[0-9a-f]{128}$/i.test(candidate)) {
    provided = Buffer.from(candidate, "hex");
  } else {
    provided = Buffer.from(candidate, "base64");
  }

  if (provided.length !== expected.length) {
    return false;
  }

  return timingSafeEqual(expected, provided);
}

export async function processPaymentWebhook(
  payload: PaymentWebhookPayload,
): Promise<PaymentWebhookResult> {
  if (!isSuccessfulPaymentStatus(payload.raw_status)) {
    return {
      success: true,
      orderId: payload.order_id,
      duplicate: false,
      paid: false,
      ignored: true,
    };
  }

  return withWebhookDb(async (db) => {
  const transactionResult = await db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, payload.order_id))
      .for("update")
      .limit(1);

    if (!order) {
      throw new WebhookHttpError("Order not found", 404);
    }

    const findPayment = async () =>
      tx
        .select({
          orderId: payments.orderId,
          amountPaidCents: payments.amountPaidCents,
          currency: payments.currency,
        })
        .from(payments)
        .where(eq(payments.gatewayRef, payload.gateway_ref))
        .limit(1);

    const isSamePayment = (
      payment:
        | {
            orderId: string;
            amountPaidCents: number;
            currency: string;
          }
        | undefined,
    ): boolean =>
      payment !== undefined &&
      payment.orderId === order.id &&
      payment.amountPaidCents === payload.amount_paid_cents &&
      payment.currency === payload.currency;

    // Fast path for a redelivered webhook that has already been committed.
    const [existingPayment] = await findPayment();
    if (existingPayment) {
      if (isSamePayment(existingPayment)) {
        return {
          kind: "success" as const,
          value: {
            success: true,
            orderId: order.id,
            duplicate: true,
            paid: true,
            ignored: false,
          },
        };
      }

      throw new WebhookHttpError(
        "Gateway reference was already used for a different payment",
        409,
      );
    }

    if (order.status !== "pending_payment") {
      throw new WebhookHttpError("Order is not pending payment", 409);
    }

    if (
      payload.amount_paid_cents !== order.totalChargedCents ||
      payload.currency !== order.currency
    ) {
      // Return a sentinel so the transaction commits before the audit record is
      // written. Throwing here would roll back the audit insert along with it.
      return {
        kind: "amount_mismatch" as const,
        orderId: order.id,
        metadata: {
          gateway_ref: payload.gateway_ref,
          expected_amount: order.totalChargedCents,
          received_amount: payload.amount_paid_cents,
          expected_currency: order.currency,
          received_currency: payload.currency,
        },
      };
    }

    const inserted = await tx
      .insert(payments)
      .values({
        orderId: order.id,
        gatewayRef: payload.gateway_ref,
        amountPaidCents: payload.amount_paid_cents,
        currency: payload.currency,
        rawStatus: payload.raw_status,
        webhookVerifiedAt: new Date(),
      })
      .onConflictDoNothing({ target: payments.gatewayRef })
      .returning({ id: payments.id });

    if (inserted.length === 0) {
      // Another delivery committed between the check above and the insert.
      const [winner] = await findPayment();
      if (isSamePayment(winner)) {
        return {
          kind: "success" as const,
          value: {
            success: true,
            orderId: order.id,
            duplicate: true,
            paid: true,
            ignored: false,
          },
        };
      }

      throw new WebhookHttpError(
        "Gateway reference was already used for a different payment",
        409,
      );
    }

    const updated = await tx
      .update(orders)
      .set({ status: "paid" })
      .where(and(eq(orders.id, order.id), eq(orders.status, "pending_payment")))
      .returning({ id: orders.id });

    if (updated.length > 0) {
      await tx.insert(auditLogs).values({
        actorId: null,
        actorRoleSnapshot: "system",
        targetType: "order",
        targetId: order.id,
        action: "order_marked_paid",
        metadataJson: { gateway_ref: payload.gateway_ref },
      });
    }

    if (updated.length === 0) {
      throw new WebhookHttpError("Order is no longer pending payment", 409);
    }

    return {
      kind: "success" as const,
      value: {
        success: true,
        orderId: order.id,
        duplicate: false,
        paid: true,
        ignored: false,
      },
    };
  });

  if (transactionResult.kind === "amount_mismatch") {
    const since = new Date(Date.now() - 60000);
    const recent = await db
      .select({ id: auditLogs.id })
      .from(auditLogs)
      .where(and(
        eq(auditLogs.targetId, transactionResult.orderId),
        eq(auditLogs.action, "webhook_amount_mismatch"),
        gte(auditLogs.createdAt, since),
      ))
      .limit(1);

    if (recent.length === 0) {
      await db.insert(auditLogs).values({
        actorId: null,
        actorRoleSnapshot: "system",
        targetType: "order",
        targetId: transactionResult.orderId,
        action: "webhook_amount_mismatch",
        metadataJson: transactionResult.metadata,
      });
    }

    throw new WebhookHttpError("Payment amount or currency does not match order", 409);
  }

  return transactionResult.value as PaymentWebhookResult;
  });
}
