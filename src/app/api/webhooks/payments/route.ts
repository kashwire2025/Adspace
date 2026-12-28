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

const SIGNATURE_HEADERS = [
  "x-payment-signature",
  "x-webhook-signature",
  "x-adspace-signature",
  "signature",
] as const;

/**
 * Payment gateway webhook. The raw request body is verified with an HMAC-SHA-512
 * signature before any JSON parsing or database work. Frontend redirects never
 * reach this endpoint and never determine payment state.
 */
export async function POST(request: Request): Promise<Response> {
  const rawBody = await request.text();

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