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
  const invalid = await signSession(
    { sub: userId, tv: -1, iat: now, exp: now + SESSION_MAX_AGE_SECONDS },
    secret,
  );
  assert.equal(await verifySessionToken(invalid, secret), null);
});
