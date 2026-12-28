import { eq } from "drizzle-orm";

import { requireUserApi } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import { bumpTokenVersion } from "@/lib/auth/session";
import { writeAuditLog } from "@/lib/admin/audit";
import { errorResponse, jsonResponse } from "@/lib/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: RouteContext): Promise<Response> {
  const auth = await requireUserApi();
  if (auth.response) return auth.response;
  const user = auth.user;
  if (!user) return errorResponse("Unauthorized", 401);
  if (user.role !== "owner") return errorResponse("Forbidden", 403);

  const { id } = await params;
  const db = getDb();
  const [target] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!target) return errorResponse("User not found", 404);
  if (target.role === "owner") {
    await writeAuditLog({ actorId: user.id, actorRole: user.role, action: "staff.revoke.forbidden", targetType: "user", targetId: id, metadata: { reason: "CANNOT_MODIFY_OWNER_ACCOUNT" } });
    return errorResponse("CANNOT_MODIFY_OWNER_ACCOUNT", 403);
  }

  await db
    .update(users)
    .set({ status: "suspended" })
    .where(eq(users.id, id));
  await bumpTokenVersion(id);

  await writeAuditLog({
    actorId: user.id,
    actorRole: user.role,
    action: "staff.suspend",
    targetType: "user",
    targetId: id,
    metadata: { previousStatus: target.status },
  });

  return jsonResponse({ id, suspended: true }, 200);
}