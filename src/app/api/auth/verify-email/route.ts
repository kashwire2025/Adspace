import { eq } from "drizzle-orm";
import { createHash } from "node:crypto";

import { getDb } from "@/lib/db/client";
import { emailVerificationTokens, users } from "@/lib/db/schema";
import { errorResponse, jsonResponse } from "@/lib/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const token = url.searchParams.get("token");
  if (!token) return errorResponse("Missing token", 400);

  const hash = createHash("sha256").update(token).digest("hex");
  const db = getDb();
  const [record] = await db
    .select()
    .from(emailVerificationTokens)
    .where(eq(emailVerificationTokens.tokenHash, hash))
    .limit(1);
  if (!record) return errorResponse("Invalid token", 404);
  if (record.usedAt) return errorResponse("Token already used", 409);
  if (new Date(record.expiresAt) < new Date()) return errorResponse("Token expired", 410);

  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({ emailVerifiedAt: new Date() })
      .where(eq(users.id, record.userId));
    await tx
      .update(emailVerificationTokens)
      .set({ usedAt: new Date() })
      .where(eq(emailVerificationTokens.id, record.id));
  });

  return jsonResponse({ verified: true }, 200);
}
