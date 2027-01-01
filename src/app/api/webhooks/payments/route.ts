import { errorResponse } from "@/lib/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The provider-neutral webhook is intentionally disabled. Adspace currently
 * accepts payment notifications only through the Paystack-specific endpoint,
 * which verifies the provider signature and independently verifies the
 * transaction amount, currency, and locked payment attempt.
 */
export async function POST(): Promise<Response> {
  return errorResponse("This payment webhook is disabled. Use the configured Paystack webhook endpoint.", 410);
}
