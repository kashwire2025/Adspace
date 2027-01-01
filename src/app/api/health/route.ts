import { sql } from "drizzle-orm";

import { getDb } from "@/lib/db/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Public readiness probe. Returns no configuration details or secret values.
 * A 503 means at least one critical runtime dependency is unavailable.
 */
export async function GET(): Promise<Response> {
  const databaseConfigured = Boolean(process.env.DATABASE_URL?.trim());
  const sessionSecretConfigured =
    (process.env.SESSION_SECRET?.trim().length ?? 0) >= 32;
  const webhookSecretConfigured = Boolean(
    process.env.PAYMENT_WEBHOOK_SECRET?.trim(),
  );
  const emailConfigured = Boolean(
    process.env.BREVO_API_KEY?.trim() &&
      process.env.EMAIL_FROM_ADDRESS?.trim(),
  );

  let databaseReachable = false;
  if (databaseConfigured) {
    try {
      await getDb().execute(sql`select 1`);
      databaseReachable = true;
    } catch (error) {
      console.error(
        JSON.stringify({
          event: "health_check_database_failed",
          errorType: error instanceof Error ? error.name : "unknown",
        }),
      );
    }
  }

  const ready =
    databaseConfigured &&
    databaseReachable &&
    sessionSecretConfigured &&
    webhookSecretConfigured &&
    emailConfigured;

  return Response.json(
    { status: ready ? "ok" : "not_ready" },
    {
      status: ready ? 200 : 503,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
