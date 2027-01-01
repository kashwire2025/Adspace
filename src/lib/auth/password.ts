import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const SCHEME = "scrypt";
const SALT_BYTES = 16;
const KEY_BYTES = 64;

// Fixed, non-user credential used to keep unknown-account login attempts on
// the same scrypt work path as existing accounts.
export const DUMMY_PASSWORD_HASH =
  "scrypt$00000000000000000000000000000000$ebeb4c964fe37cb7d811cc8ee53994ea30830b8fc9082f25165066d248a5d35d03f4618f88a058607faf87045cf158f126a8ce29312d63ea14e86199e7bfce15";

/** Returns a scrypt hash in the form `scrypt$<salt hex>$<hash hex>`. */
export function hashPassword(password: string): string {
  const salt = randomBytes(SALT_BYTES).toString("hex");
  const hash = scryptSync(password, salt, KEY_BYTES).toString("hex");
  return `${SCHEME}$${salt}$${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== SCHEME) {
    return false;
  }

  const salt = parts[1];
  const expectedHex = parts[2];
  if (!salt || !expectedHex) {
    return false;
  }

  const expected = Buffer.from(expectedHex, "hex");
  if (expected.length !== KEY_BYTES) {
    return false;
  }

  const actual = scryptSync(password, salt, KEY_BYTES);
  return timingSafeEqual(expected, actual);
}
