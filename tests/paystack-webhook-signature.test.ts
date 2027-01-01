import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";

import { verifyPaystackWebhookSignature } from "../src/lib/payments/paystack-webhook-signature";

const secret = "whsec_test_signing_secret";
const body = JSON.stringify({ event: "charge.success", data: { reference: "test-reference" } });
const now = 1_800_000_000_000;

test("accepts the current timestamped Paystack webhook signature", () => {
  const timestamp = String(Math.floor(now / 1000));
  const digest = createHmac("sha512", secret).update(`${timestamp}.${body}`).digest("hex");
  assert.equal(verifyPaystackWebhookSignature(body, `t=${timestamp},v1=key-1:${digest}`, secret, now), true);
});

test("accepts a valid rotated v1 signature among multiple signatures", () => {
  const timestamp = String(Math.floor(now / 1000));
  const digest = createHmac("sha512", secret).update(`${timestamp}.${body}`).digest("hex");
  assert.equal(verifyPaystackWebhookSignature(body, `t=${timestamp},v1=old-key:invalid,v1=new-key:${digest}`, secret, now), true);
});

test("rejects stale, future, malformed, and tampered timestamped signatures", () => {
  const stale = String(Math.floor(now / 1000) - 301);
  const staleDigest = createHmac("sha512", secret).update(`${stale}.${body}`).digest("hex");
  assert.equal(verifyPaystackWebhookSignature(body, `t=${stale},v1=key:${staleDigest}`, secret, now), false);
  assert.equal(verifyPaystackWebhookSignature(body, `t=not-a-time,v1=key:${"a".repeat(128)}`, secret, now), false);
  const timestamp = String(Math.floor(now / 1000));
  const digest = createHmac("sha512", secret).update(`${timestamp}.${body}`).digest("hex");
  assert.equal(verifyPaystackWebhookSignature(body + " ", `t=${timestamp},v1=key:${digest}`, secret, now), false);
});

test("retains legacy raw-body HMAC compatibility", () => {
  const digest = createHmac("sha512", secret).update(body).digest("hex");
  assert.equal(verifyPaystackWebhookSignature(body, digest, secret, now), true);
  assert.equal(verifyPaystackWebhookSignature(body, `sha512=${digest}`, secret, now), true);
});
