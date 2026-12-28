import { eq } from "drizzle-orm";

import { requireUserApi } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { orders } from "@/lib/db/schema";
import { writeAuditLog } from "@/lib/admin/audit";
import { errorResponse, jsonResponse } from "@/lib/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteContext): Promise<Response> {
  const auth = await requireUserApi();
  if (auth.response) return auth.response;
  const user = auth.user;
  if (!user || user.role !== "owner") return errorResponse("Forbidden", 403);

  const { id } = await params;
  const db = getDb();
  let body: unknown;
  try { body = await request.json(); } catch { return errorResponse("Invalid JSON body", 400); }
  const enabled = (body as Record<string, unknown>).enabled;
  if (typeof enabled !== "boolean") return errorResponse("enabled must be boolean", 422);

  await db.update(orders).set({ isPublicShareEnabled: enabled }).where(eq(orders.id, id));
  await writeAuditLog({
    actorId: user.id,
    actorRole: user.role,
    action: "order.share_toggle",
    targetType: "order",
    targetId: id,
    metadata: { enabled },
  });
  return jsonResponse({ id, enabled }, 200);
}
