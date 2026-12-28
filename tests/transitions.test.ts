import assert from "node:assert/strict";
import test from "node:test";

import {
  ALLOWED_TRANSITIONS,
  isAllowedTransition,
  requiredTasksFor,
} from "../src/lib/api/transitions";

test("campaign lifecycle only permits explicitly defined transitions", () => {
  assert.deepEqual(ALLOWED_TRANSITIONS.draft, []);
  assert.equal(isAllowedTransition("pending_payment", "paid"), false);
  assert.equal(isAllowedTransition("paid", "in_review"), true);
  assert.equal(isAllowedTransition("paid", "live"), true);
  assert.equal(isAllowedTransition("live", "paused_pending_settlement"), true);
  assert.equal(isAllowedTransition("paused_pending_settlement", "refunded"), true);
  assert.equal(isAllowedTransition("refunded", "live"), false);
});

test("launching a campaign requires both review and launch permissions", () => {
  assert.deepEqual(requiredTasksFor("paid", "live"), [
    "review_orders",
    "launch_campaigns",
  ]);
});

test("settlement transitions require the refund settlement permission", () => {
  assert.deepEqual(
    requiredTasksFor("paused_pending_settlement", "refunded"),
    ["settle_refunds"],
  );
});

test("rejection requires review permission", () => {
  assert.deepEqual(requiredTasksFor("in_review", "rejected"), ["review_orders"]);
});
