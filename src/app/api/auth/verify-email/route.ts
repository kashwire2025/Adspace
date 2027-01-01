import { and, eq, gt, isNull } from "drizzle-orm";
import { createHash } from "node:crypto";

import { getWebhookDb } from "@/lib/db/transaction-client";
import { emailVerificationTokens, users } from "@/lib/db/schema";
import { errorResponse, jsonResponse } from "@/lib/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Verification is a state-changing action and is intentionally POST-only.
// Automated scanners that prefetch email links cannot consume tokens.
export async function GET(): Promise<Response> {
  return errorResponse("Use the verification form to confirm this link", 405);
}

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  const token = (body as { token?: unknown } | null)?.token;
  if (typeof token !== "string" || token.length === 0 || token.length > 512) {
    return errorResponse("Invalid token", 400);
  }

  const tokenHash = createHash("sha256").update(token).digest("hex");
  const now = new Date();
  const db = getWebhookDb();

  const result = await db.transaction(async (tx) => {
    const [record] = await tx
      .select({ id: emailVerificationTokens.id, userId: emailVerificationTokens.userId })
      .from(emailVerificationTokens)
      .where(eq(emailVerificationTokens.tokenHash, tokenHash))
      .limit(1);

    if (!record) return { status: "invalid" as const };

    const [consumed] = await tx
      .update(emailVerificationTokens)
      .set({ usedAt: now })
      .where(and(
        eq(emailVerificationTokens.id, record.id),
        isNull(emailVerificationTokens.usedAt),
        gt(emailVerificationTokens.expiresAt, now),
      ))
      .returning({ id: emailVerificationTokens.id });

    if (!consumed) {
      const [latest] = await tx
        .select({
          usedAt: emailVerificationTokens.usedAt,
          expiresAt: emailVerificationTokens.expiresAt,
        })
        .from(emailVerificationTokens)
        .where(eq(emailVerificationTokens.id, record.id))
        .limit(1);

      if (latest?.usedAt) return { status: "used" as const };
      if (!latest || latest.expiresAt <= now) return { status: "expired" as const };
      return { status: "invalid" as const };
    }

    await tx
      .update(users)
      .set({ emailVerifiedAt: now })
      .where(eq(users.id, record.userId));

    return { status: "verified" as const };
  });

  if (result.status === "used") return errorResponse("Token already used", 409);
  if (result.status === "expired") return errorResponse("Token expired", 410);
  if (result.status === "invalid") return errorResponse("Invalid token", 404);
  return jsonResponse({ verified: true }, 200);
}
