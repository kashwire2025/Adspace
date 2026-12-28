export const SESSION_COOKIE = "adspace_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export type SessionClaims = {
  sub: string;
  tv: number;
  iat: number;
  exp: number;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const textEncoder = new TextEncoder();

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlDecode(value: string): Uint8Array {
  const padded = value
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function hmacSha256(secret: string, value: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, textEncoder.encode(value));
  return base64UrlEncode(new Uint8Array(signature));
}

function timingSafeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) {
    return false;
  }

  let difference = 0;
  for (let i = 0; i < left.length; i += 1) {
    difference |= left.charCodeAt(i) ^ right.charCodeAt(i);
  }
  return difference === 0;
}

function parseClaims(body: string): SessionClaims | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(base64UrlDecode(body)));
  } catch {
    return null;
  }

  if (typeof parsed !== "object" || parsed === null) {
    return null;
  }

  const record = parsed as Record<string, unknown>;
  const { sub, tv, iat, exp } = record;

  if (
    typeof sub !== "string" ||
    !UUID_PATTERN.test(sub) ||
    typeof tv !== "number" ||
    !Number.isSafeInteger(tv) ||
    tv < 0 ||
    typeof iat !== "number" ||
    typeof exp !== "number" ||
    !Number.isSafeInteger(iat) ||
    !Number.isSafeInteger(exp) ||
    iat < 0 ||
    exp <= iat ||
    exp - iat > SESSION_MAX_AGE_SECONDS
  ) {
    return null;
  }

  return { sub, tv, iat, exp };
}

export async function signSession(
  claims: SessionClaims,
  secret: string,
): Promise<string> {
  const body = base64UrlEncode(textEncoder.encode(JSON.stringify(claims)));
  const signature = await hmacSha256(secret, body);
  return `${body}.${signature}`;
}

/** Verifies the HMAC, claims, and expiry without touching the database. */
export async function verifySessionToken(
  value: string,
  secret: string,
): Promise<SessionClaims | null> {
  const parts = value.split(".");
  if (parts.length !== 2) {
    return null;
  }
  const [body, signature] = parts;
  if (!body || !signature) {
    return null;
  }

  const expected = await hmacSha256(secret, body);
  if (!timingSafeEqual(expected, signature)) {
    return null;
  }

  const claims = parseClaims(body);
  if (!claims) {
    return null;
  }

  const now = Math.floor(Date.now() / 1000);
  if (claims.exp <= now || claims.iat > now + 60) {
    return null;
  }

  return claims;
}
