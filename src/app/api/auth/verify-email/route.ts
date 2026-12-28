import { and, eq, gt, isNull } from "drizzle-orm";
import { createHash } from "node:crypto";

import { getDb } from "@/lib/db/client";
import { emailVerificationTokens, users } from "@/lib/db/schema";
import { errorResponse, jsonResponse } from "@/lib/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const token = url.searchParams.get("token");
  if (!token || token.length > 512) return errorResponse("Invalid token", 400);

  const hash = createHash("sha256").update(token).digest("hex");
  const db = getDb();
  const [record] = await db
    .select({ id: emailVerificationTokens.id, userId: emailVerificationTokens.userId })
    .from(emailVerificationTokens)
    .where(eq(emailVerificationTokens.tokenHash, hash))
    .limit(1);

  if (!record) return errorResponse("Invalid token", 404);

  const now = new Date();
  const consumed = await db.transaction(async (tx) => {
    // Atomic compare-and-set: only one concurrent request can consume a token,
    // and an expired token can never be consumed.
    const [tokenRow] = await tx
      .update(emailVerificationTokens)
      .set({ usedAt: now })
      .where(and(
        eq(emailVerificationTokens.id, record.id),
        isNull(emailVerificationTokens.usedAt),
        gt(emailVerificationTokens.expiresAt, now),
      ))
      .returning({ id: emailVerificationTokens.id });

    if (!tokenRow) return false;

    await tx
      .update(users)
      .set({ emailVerifiedAt: now })
      .where(eq(users.id, record.userId));

    return true;
  });

  if (!consumed) {
    const [latest] = await db
      .select({ usedAt: emailVerificationTokens.usedAt, expiresAt: emailVerificationTokens.expiresAt })
      .from(emailVerificationTokens)
      .where(eq(emailVerificationTokens.id, record.id))
      .limit(1);
    if (latest?.usedAt) return errorResponse("Token already used", 409);
    if (!latest || latest.expiresAt <= now) return errorResponse("Token expired", 410);
    return errorResponse("Unable to verify token", 409);
  }

  return jsonResponse({ verified: true }, 200);
}
