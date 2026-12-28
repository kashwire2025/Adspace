import "server-only";

export function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret) {
    throw new Error("Missing required environment variable: SESSION_SECRET.");
  }
  if (secret.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters. Generate one with: openssl rand -base64 48");
  }
  return secret;
}

export function getPaymentWebhookSecret(): string {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET?.trim();
  if (!secret) {
    throw new Error("Missing required environment variable: PAYMENT_WEBHOOK_SECRET.");
  }
  return secret;
}
