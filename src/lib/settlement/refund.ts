import { eq } from "drizzle-orm";

import { getWebhookDb } from "@/lib/db/transaction-client";
import { auditLogs, orders } from "@/lib/db/schema";
import { writeAuditLog } from "@/lib/admin/audit";

export type SettleRefundResult = {
  orderId: string;
  status: string;
  refundableAdSpendCents: number;
  refundableCommissionCents: number;
  totalRefundCents: number;
  idempotentReplay: boolean;
};

export type CommissionRule = "non_refundable_once_live" | "pro_rata";

export function calculateRefundAmounts(input: {
  adSpendCents: number;
  commissionCents: number;
  finalSpentCents: number;
  commissionRule: CommissionRule;
}) {
  const unspentExternalAdBudgetCents = Math.max(0, input.adSpendCents - input.finalSpentCents);
  const refundableCommissionCents =
    input.commissionRule === "pro_rata" && input.adSpendCents > 0
      ? Math.floor((unspentExternalAdBudgetCents * input.commissionCents) / input.adSpendCents)
      : 0;
  const totalRefundCents = refundableCommissionCents;
  const fullyRefunded = input.commissionCents > 0 && refundableCommissionCents >= input.commissionCents;
  const status = totalRefundCents === 0 ? "settled" : fullyRefunded ? "refunded" : "partially_refunded";
  return {
    refundableAdSpendCents: 0,
    unspentExternalAdBudgetCents,
    refundableCommissionCents,
    totalRefundCents,
    status,
  } as const;
}

export async function settleOrderRefund(input: {
  orderId: string;
  finalSpentCents: number;
  commissionRule: CommissionRule;
  actorId: string | null;
  actorRole: string;
}): Promise<SettleRefundResult> {
  const db = getWebhookDb();

  return db.transaction(async (tx) => {
    const [locked] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, input.orderId))
      .for("update");
    if (!locked) throw new Error("Order not found");

    // Idempotent replay: already settled.
    const alreadyRefundedCents = locked.refundedCents ?? 0;
    if (locked.status === "settled" || (alreadyRefundedCents > 0 && locked.status !== "paused_pending_settlement")) {
      return {
        orderId: locked.id,
        status: locked.status,
        refundableAdSpendCents: 0,
        refundableCommissionCents: 0,
        totalRefundCents: alreadyRefundedCents,
        idempotentReplay: true,
      };
    }

    if (locked.status !== "paused_pending_settlement") {
      throw new Error("Order is not pending settlement");
    }
    if (input.finalSpentCents > locked.adSpendCents) {
      throw new Error("final_spent_cents cannot exceed ad_spend_cents");
    }

    // Ad spend is external; only Adspace's own fee can be refunded.
    const refund = calculateRefundAmounts({
      adSpendCents: locked.adSpendCents,
      commissionCents: locked.commissionCents,
      finalSpentCents: input.finalSpentCents,
      commissionRule: input.commissionRule,
    });
    const refundableAdSpend = refund.refundableAdSpendCents;
    const unspentExternalAdBudget = refund.unspentExternalAdBudgetCents;
    const commissionRefund = refund.refundableCommissionCents;
    const totalRefund = refund.totalRefundCents;
    const newStatus = refund.status;

    await tx
      .update(orders)
      .set({
        status: newStatus,
        finalSpentCents: input.finalSpentCents,
        refundedCents: totalRefund,
      })
      .where(eq(orders.id, input.orderId));

    await tx.insert(auditLogs).values({
      actorId: input.actorId,
      actorRoleSnapshot: input.actorRole || "system",
      targetType: "order",
      targetId: input.orderId,
      action: "order.settle",
      metadataJson: {
        final_spent_cents: input.finalSpentCents,
        commission_rule: input.commissionRule,
        refundable_ad_spend: refundableAdSpend,
        unspent_external_ad_budget: unspentExternalAdBudget,
        commission_refund: commissionRefund,
        total_refund: totalRefund,
        new_status: newStatus,
      },
    });

    return {
      orderId: input.orderId,
      status: newStatus,
      refundableAdSpendCents: refundableAdSpend,
      refundableCommissionCents: commissionRefund,
      totalRefundCents: totalRefund,
      idempotentReplay: false,
    };
  });
}
