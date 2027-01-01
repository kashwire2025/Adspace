import assert from "node:assert/strict";
import test from "node:test";

import { calculateRefundAmounts } from "../src/lib/settlement/refund-calculation";

test("Adspace never refunds the external advertising budget", () => {
  const result = calculateRefundAmounts({
    adSpendCents: 50_000,
    commissionCents: 10_000,
    finalSpentCents: 0,
    commissionRule: "non_refundable_once_live",
  });
  assert.equal(result.refundableAdSpendCents, 0);
  assert.equal(result.totalRefundCents, 0);
  assert.equal(result.status, "settled");
});

test("pro-rata policy refunds only Adspace's service fee portion", () => {
  const result = calculateRefundAmounts({
    adSpendCents: 50_000,
    commissionCents: 10_000,
    finalSpentCents: 25_000,
    commissionRule: "pro_rata",
  });
  assert.equal(result.refundableAdSpendCents, 0);
  assert.equal(result.unspentExternalAdBudgetCents, 25_000);
  assert.equal(result.refundableCommissionCents, 5_000);
  assert.equal(result.totalRefundCents, 5_000);
  assert.equal(result.status, "partially_refunded");
});

test("a full pro-rata service-fee refund is marked refunded", () => {
  const result = calculateRefundAmounts({
    adSpendCents: 50_000,
    commissionCents: 10_000,
    finalSpentCents: 0,
    commissionRule: "pro_rata",
  });
  assert.equal(result.totalRefundCents, 10_000);
  assert.equal(result.status, "refunded");
});
