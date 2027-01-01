import assert from "node:assert/strict";
import test from "node:test";

import { calculatePaystackCustomerFee } from "../src/lib/payments/paystack-fees";

test("waives the NGN 100 component when the gross payment remains below NGN 2,500", () => {
  assert.equal(calculatePaystackCustomerFee(240_000, "card", "NGN"), 3_655);
});

test("applies the NGN 100 component when gross-up moves payment over NGN 2,500", () => {
  assert.equal(calculatePaystackCustomerFee(247_000, "card", "NGN"), 13_914);
});

test("caps the local NGN fee at NGN 2,000", () => {
  assert.equal(calculatePaystackCustomerFee(20_000_000, "bank_transfer", "NGN"), 200_000);
});

test("grosses up USD card fees at 3.9 percent", () => {
  assert.equal(calculatePaystackCustomerFee(10_000, "card", "USD"), 406);
});

test("rejects invalid payment amounts", () => {
  assert.throws(() => calculatePaystackCustomerFee(0, "card", "NGN"), RangeError);
  assert.throws(() => calculatePaystackCustomerFee(1.5, "card", "USD"), RangeError);
});
