import assert from "node:assert/strict";
import test, { after, before } from "node:test";

import { calculatePaystackCustomerFee } from "../src/lib/payments/paystack-fees";

const feeEnvNames = ["PAYSTACK_FEE_CARD_NGN_BPS", "PAYSTACK_FEE_CARD_NGN_FIXED_MINOR", "PAYSTACK_FEE_CARD_NGN_CAP_MINOR", "PAYSTACK_FEE_BANK_TRANSFER_NGN_BPS", "PAYSTACK_FEE_BANK_TRANSFER_NGN_FIXED_MINOR", "PAYSTACK_FEE_BANK_TRANSFER_NGN_CAP_MINOR", "PAYSTACK_FEE_CARD_USD_BPS", "PAYSTACK_FEE_CARD_USD_FIXED_MINOR", "PAYSTACK_FEE_CARD_USD_CAP_MINOR"];
const savedFeeEnv = new Map<string, string | undefined>();
before(() => { for (const name of feeEnvNames) { savedFeeEnv.set(name, process.env[name]); delete process.env[name]; } });
after(() => { for (const [name, value] of savedFeeEnv) { if (value === undefined) delete process.env[name]; else process.env[name] = value; } });

test("passes through the conservative international NGN card rate including the fixed fee", () => {
  assert.equal(calculatePaystackCustomerFee(240_000, "card", "NGN"), 20_146);
});

test("does not apply the local NGN card cap to an international-card estimate", () => {
  assert.ok(calculatePaystackCustomerFee(20_000_000, "card", "NGN") > 200_000);
});

test("applies the NGN 100 waiver below NGN 2,500 for local transfer pricing", () => {
  assert.equal(calculatePaystackCustomerFee(240_000, "bank_transfer", "NGN"), 3_655);
});

test("caps local NGN transfer pricing at NGN 2,000", () => {
  assert.equal(calculatePaystackCustomerFee(20_000_000, "bank_transfer", "NGN"), 200_000);
});

test("grosses up USD card fees at 3.9 percent", () => {
  assert.equal(calculatePaystackCustomerFee(10_000, "card", "USD"), 406);
});

test("rejects invalid payment amounts", () => {
  assert.throws(() => calculatePaystackCustomerFee(0, "card", "NGN"), RangeError);
  assert.throws(() => calculatePaystackCustomerFee(1.5, "card", "USD"), RangeError);
});
