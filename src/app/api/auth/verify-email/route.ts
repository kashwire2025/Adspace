import { and, eq, gt, isNull } from "drizzle-orm";
import { createHash } from "node:crypto";

import { getDb } from "@/lib/db/client";
import { getWebhookDb } from "@/lib/db/transaction-client";
import { emailVerificationTokens, users } from "@/lib/db/schema";
import { errorResponse, jsonResponse } from "@/lib/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function readToken(request: Request): string | null {
  const url = new URL(request.url);
  const token = url.searchParams.get("token");
  return token && token.length <= 512 ? token : null;
}

/**
 * Email security scanners commonly follow links automatically. GET therefore
 * validates a token without consuming it; the user must explicitly POST to
 * complete verification.
 */
export async function GET(request: Request): Promise<Response> {
  const token = readToken(request);
  if (!token) return errorResponse("Invalid token", 400);

  const now = new Date();
  const [record] = await getDb()
    .select({ id: emailVerificationTokens.id })
    .from(emailVerificationTokens)
    .where(and(
      eq(emailVerificationTokens.tokenHash, hashToken(token)),
      isNull(emailVerificationTokens.usedAt),
      gt(emailVerificationTokens.expiresAt, now),
    ))
    .limit(1);

  if (!record) return errorResponse("Invalid or expired token", 404);
  return jsonResponse({ valid: true }, 200);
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

  const tokenHash = hashToken(token);
  const now = new Date();
  const db = getWebhookDb();

  const result = await db.transaction(async (tx) => {
    const [record] = await tx
      .select({ id: emailVerificationTokens.id, userId: emailVerificationTokens.userId })
      .from(emailVerificationTokens)
      .where(eq(emailVerificationTokens.tokenHash, tokenHash))
      .limit(1);

    if (!record) return { status: "invalid" as const };

    // Compare-and-set ensures only one request can consume an unexpired token.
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
