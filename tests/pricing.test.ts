import assert from "node:assert/strict";
import test from "node:test";

import { calculatePricing, getPlatformFeeTier } from "../src/lib/pricing";

test("Adspace fee calculation excludes the external advertising budget", () => {
  const quote = calculatePricing(5_000);
  assert.equal(quote.platformFeeCents, 1_000);
  assert.equal(quote.fxFeeCents, 100);
  assert.equal(quote.gatewayFeeCents, 0);
  assert.equal(quote.totalChargedCents, 1_100);
  assert.notEqual(quote.totalChargedCents, 5_000 + quote.platformFeeCents + quote.fxFeeCents);
});

test("existing service-fee tiers remain unchanged", () => {
  assert.equal(getPlatformFeeTier(5_000).basisPoints, 2_000);
  assert.equal(getPlatformFeeTier(300_000).basisPoints, 1_500);
  assert.equal(getPlatformFeeTier(1_000_000).basisPoints, 1_000);
  assert.equal(calculatePricing(300_000).totalChargedCents, 45_100);
  assert.equal(calculatePricing(1_000_000).totalChargedCents, 100_100);
});

test("flat FX fee is one US dollar regardless of advertising budget", () => {
  assert.equal(calculatePricing(5_000).fxFeeCents, 100);
  assert.equal(calculatePricing(10_000_000).fxFeeCents, 100);
});

test("pricing rejects amounts outside configured spend limits", () => {
  assert.throws(() => calculatePricing(4_999), RangeError);
  assert.throws(() => calculatePricing(1_000_000_001), RangeError);
});
