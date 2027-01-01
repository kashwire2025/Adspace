import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { requireUserApi } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import { errorResponse, jsonResponse } from "@/lib/api/http";
import { isIsoCountryCode } from "@/lib/countries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({ country: z.string().length(2).refine(isIsoCountryCode) });

export async function POST(request: Request): Promise<Response> {
  const auth = await requireUserApi();
  if (auth.response) return auth.response;
  if (request.headers.get("origin") !== new URL(request.url).origin) return errorResponse("Invalid request origin", 403);
  let body: unknown;
  try { body = await request.json(); } catch { return errorResponse("Invalid JSON body", 400); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return errorResponse("Select a valid country.", 422);
  const db = getDb();
  const updated = await db.update(users).set({ country: parsed.data.country })
    .where(and(eq(users.id, auth.user.id), isNull(users.country)))
    .returning({ id: users.id });
  if (!updated.length) return errorResponse("Your registered country is already set. Contact support if it needs correction.", 409);
  return jsonResponse({ country: parsed.data.country });
}
