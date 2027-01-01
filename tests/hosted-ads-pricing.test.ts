import assert from "node:assert/strict";
import test from "node:test";

import {
  calculateHostedAdPrice,
  HOSTED_AD_CATEGORY_LIMIT,
} from "../src/lib/hosted-ads/pricing";

test("14-day hosted ad pricing adds 30% of base price per additional category", () => {
  assert.deepEqual(calculateHostedAdPrice(14, 1).totalPriceCents, 5_000);
  assert.equal(calculateHostedAdPrice(14, 2).totalPriceCents, 6_500);
  assert.equal(calculateHostedAdPrice(14, 3).totalPriceCents, 8_000);
  assert.equal(calculateHostedAdPrice(14, 4).totalPriceCents, 9_500);
  assert.equal(calculateHostedAdPrice(14, 5).totalPriceCents, 11_000);
});

test("30-day hosted ad pricing adds 30% of base price per additional category", () => {
  assert.equal(calculateHostedAdPrice(30, 1).totalPriceCents, 10_000);
  assert.equal(calculateHostedAdPrice(30, 2).totalPriceCents, 13_000);
  assert.equal(calculateHostedAdPrice(30, 3).totalPriceCents, 16_000);
  assert.equal(calculateHostedAdPrice(30, 4).totalPriceCents, 19_000);
  assert.equal(calculateHostedAdPrice(30, 5).totalPriceCents, 22_000);
});

test("hosted ad pricing rejects zero, fractional, and more than five categories", () => {
  assert.equal(HOSTED_AD_CATEGORY_LIMIT, 5);
  assert.throws(() => calculateHostedAdPrice(14, 0), RangeError);
  assert.throws(() => calculateHostedAdPrice(14, 1.5), RangeError);
  assert.throws(() => calculateHostedAdPrice(14, 6), RangeError);
});
