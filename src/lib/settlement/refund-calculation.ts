import type { CommissionRule } from "./refund";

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
