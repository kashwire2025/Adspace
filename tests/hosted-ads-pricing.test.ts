import assert from "node:assert/strict";
import test from "node:test";
import { calculateHostedAdPrice, HOSTED_AD_CATEGORY_LIMIT } from "../src/lib/hosted-ads/pricing";

test("Standard daily pricing is $5 plus $2.50 per additional category", () => {
  assert.deepEqual([1,2,3,4,5].map(n => calculateHostedAdPrice("standard",30,n).totalPriceCents), [15000,22500,30000,37500,45000]);
  assert.deepEqual([1,2,3,4,5].map(n => calculateHostedAdPrice("standard",14,n).totalPriceCents), [7000,10500,14000,17500,21000]);
});

test("Premium daily pricing is $15 plus $7.50 per additional category", () => {
  assert.deepEqual([1,2,3,4,5].map(n => calculateHostedAdPrice("premium",30,n).totalPriceCents), [45000,67500,90000,112500,135000]);
  assert.deepEqual([1,2,3,4,5].map(n => calculateHostedAdPrice("premium",14,n).totalPriceCents), [21000,31500,42000,52500,63000]);
});

test("hosted ad pricing rejects invalid duration and category counts", () => {
  assert.equal(HOSTED_AD_CATEGORY_LIMIT, 5);
  assert.throws(() => calculateHostedAdPrice("standard",14,0), RangeError);
  assert.throws(() => calculateHostedAdPrice("standard",14,1.5), RangeError);
  assert.throws(() => calculateHostedAdPrice("standard",14,6), RangeError);
  assert.throws(() => calculateHostedAdPrice("standard",21 as unknown as 14,1), RangeError);
});
