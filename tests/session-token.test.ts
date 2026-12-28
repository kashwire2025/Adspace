import assert from "node:assert/strict";
import test from "node:test";

import {
  SESSION_MAX_AGE_SECONDS,
  signSession,
  verifySessionToken,
} from "../src/lib/auth/session-token";

const secret = "test-session-secret-with-more-than-32-characters";
const userId = "7d1b8b4f-64a2-4f4a-9f9e-0f8e8f0c7c42";

test("signed session tokens round-trip", async () => {
  const now = Math.floor(Date.now() / 1000);
  const claims = { sub: userId, tv: 1, iat: now, exp: now + SESSION_MAX_AGE_SECONDS };
  const token = await signSession(claims, secret);
  assert.deepEqual(await verifySessionToken(token, secret), claims);
});

test("session token rejects extra segments and invalid signatures", async () => {
  const now = Math.floor(Date.now() / 1000);
  const token = await signSession(
    { sub: userId, tv: 1, iat: now, exp: now + SESSION_MAX_AGE_SECONDS },
    secret,
  );
  assert.equal(await verifySessionToken(`${token}.extra`, secret), null);
  assert.equal(await verifySessionToken(token, "a-different-secret-that-is-long-enough"), null);
});

test("session token rejects excessive lifetime and invalid claims", async () => {
  const now = Math.floor(Date.now() / 1000);
  const invalidVersion = await signSession(
    { sub: userId, tv: -1, iat: now, exp: now + SESSION_MAX_AGE_SECONDS },
    secret,
  );
  const excessiveLifetime = await signSession(
    { sub: userId, tv: 1, iat: now, exp: now + SESSION_MAX_AGE_SECONDS + 1 },
    secret,
  );
  const futureIssued = await signSession(
    { sub: userId, tv: 1, iat: now + 120, exp: now + 120 + SESSION_MAX_AGE_SECONDS },
    secret,
  );
  assert.equal(await verifySessionToken(invalidVersion, secret), null);
  assert.equal(await verifySessionToken(excessiveLifetime, secret), null);
  assert.equal(await verifySessionToken(futureIssued, secret), null);
});
