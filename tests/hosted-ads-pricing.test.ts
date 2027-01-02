import assert from "node:assert/strict";
import test from "node:test";
import { calculateHostedAdPrice, HOSTED_AD_CATEGORIES, HOSTED_AD_CATEGORY_LIMIT } from "../src/lib/hosted-ads/pricing";

test("Standard daily pricing is $5 plus $2.50 per additional category", () => {
  assert.deepEqual([1,2,3,4,5].map(n => calculateHostedAdPrice("standard",1,n).totalPriceCents), [500,750,1000,1250,1500]);
  assert.deepEqual([1,2,3,4,5].map(n => calculateHostedAdPrice("standard",365,n).totalPriceCents), [182500,273750,365000,456250,547500]);
});

test("Premium daily pricing is $15 plus $7.50 per additional category", () => {
  assert.deepEqual([1,2,3,4,5].map(n => calculateHostedAdPrice("premium",1,n).totalPriceCents), [1500,2250,3000,3750,4500]);
  assert.deepEqual([1,2,3,4,5].map(n => calculateHostedAdPrice("premium",365,n).totalPriceCents), [547500,821250,1095000,1368750,1642500]);
});

test("hosted ad pricing accepts every integer duration from 1 to 365 days", () => {
  assert.equal(calculateHostedAdPrice("standard",1,1).durationDays,1);
  assert.equal(calculateHostedAdPrice("premium",365,1).durationDays,365);
  assert.equal(HOSTED_AD_CATEGORY_LIMIT,5);
});

test("hosted ad pricing rejects invalid durations and category counts", () => {
  assert.throws(() => calculateHostedAdPrice("standard",0,1),RangeError);
  assert.throws(() => calculateHostedAdPrice("standard",366,1),RangeError);
  assert.throws(() => calculateHostedAdPrice("standard",1.5,1),RangeError);
  assert.throws(() => calculateHostedAdPrice("standard",1,0),RangeError);
  assert.throws(() => calculateHostedAdPrice("standard",1,1.5),RangeError);
  assert.throws(() => calculateHostedAdPrice("standard",1,6),RangeError);
});

test("every hosted ad category has a unique id and a complete colour treatment", () => {
  const ids = HOSTED_AD_CATEGORIES.map((category) => category.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const category of HOSTED_AD_CATEGORIES) {
    assert.ok(category.color.includes("border-"), `Missing border colour for ${category.id}`);
    assert.ok(category.color.includes("bg-"), `Missing background colour for ${category.id}`);
    assert.ok(category.color.includes("text-"), `Missing text colour for ${category.id}`);
  }
});
