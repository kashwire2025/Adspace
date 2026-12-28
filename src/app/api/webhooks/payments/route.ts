import {
  normalizePaymentWebhookPayload,
  paymentWebhookSchema,
} from "@/lib/schemas/order";
import { errorResponse, jsonResponse } from "@/lib/api/http";
import { getPaymentWebhookSecret } from "@/lib/env";
import {
  WebhookHttpError,
  processPaymentWebhook,
  verifyPaymentSignature,
} from "@/lib/webhooks/payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_WEBHOOK_BYTES = 64 * 1024;
const SIGNATURE_HEADERS = [
  "x-payment-signature",
  "x-webhook-signature",
  "x-adspace-signature",
  "signature",
] as const;

async function readLimitedBody(request: Request): Promise<
  | { ok: true; body: string }
  | { ok: false; reason: "too_large" | "invalid_encoding" }
> {
  const declaredLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_WEBHOOK_BYTES) {
    return { ok: false, reason: "too_large" };
  }

  if (!request.body) return { ok: true, body: "" };

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      total += value.byteLength;
      if (total > MAX_WEBHOOK_BYTES) {
        await reader.cancel();
        return { ok: false, reason: "too_large" };
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return { ok: true, body: new TextDecoder("utf-8", { fatal: true }).decode(bytes) };
  } catch {
    return { ok: false, reason: "invalid_encoding" };
  }
}

/**
 * Verify the exact raw body before parsing. The request is size-limited because
 * this endpoint is public and unauthenticated.
 *
 * The HMAC algorithm/header format must match the payment provider's official
 * contract before production payment traffic is enabled.
 */
export async function POST(request: Request): Promise<Response> {
  const read = await readLimitedBody(request);
  if (!read.ok) {
    return read.reason === "too_large"
      ? errorResponse("Webhook payload is too large", 413)
      : errorResponse("Webhook payload must be valid UTF-8", 400);
  }
  const rawBody = read.body;

  const signature = SIGNATURE_HEADERS.map((name) =>
    request.headers.get(name),
  ).find((value): value is string => value !== null);

  let secret: string;
  try {
    secret = getPaymentWebhookSecret();
  } catch (error) {
    console.error("Payment webhook secret is not configured", error);
    return errorResponse("Webhook secret is not configured", 500);
  }

  if (!signature || !verifyPaymentSignature(rawBody, signature, secret)) {
    return errorResponse("Invalid webhook signature", 401);
  }

  let payload: unknown;
  try {
    payload = normalizePaymentWebhookPayload(JSON.parse(rawBody));
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  const parsed = paymentWebhookSchema.safeParse(payload);
  if (!parsed.success) {
    return errorResponse("Invalid webhook payload", 422, parsed.error.issues);
  }

  try {
    const result = await processPaymentWebhook(parsed.data);
    return jsonResponse({ received: true, ...result }, 200);
  } catch (error) {
    if (error instanceof WebhookHttpError) {
      return errorResponse(error.message, error.status);
    }
    console.error("POST /api/webhooks/payments failed", error);
    return errorResponse("Internal server error", 500);
  }
}
