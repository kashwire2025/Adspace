import assert from "node:assert/strict";
import test from "node:test";

import {
  DUMMY_PASSWORD_HASH,
  hashPassword,
  verifyPassword,
} from "../src/lib/auth/password";

test("password hashes verify only the original password", () => {
  const stored = hashPassword("Correct-Horse-Battery-Staple-2026");
  assert.equal(verifyPassword("Correct-Horse-Battery-Staple-2026", stored), true);
  assert.equal(verifyPassword("incorrect-password", stored), false);
});

test("dummy account hash is a valid scrypt work path but never authenticates", () => {
  assert.equal(
    verifyPassword("some-user-supplied-password", DUMMY_PASSWORD_HASH),
    false,
  );
});

test("malformed password hashes fail closed", () => {
  assert.equal(verifyPassword("anything", "invalid"), false);
});
