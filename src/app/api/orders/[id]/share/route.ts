import { eq } from "drizzle-orm";

import { requireUserApi } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { orders } from "@/lib/db/schema";
import { getOrderAccess } from "@/lib/api/orders-access";
import { errorResponse, jsonResponse } from "@/lib/api/http";
import { writeAuditLog } from "@/lib/admin/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteContext): Promise<Response> {
  const auth = await requireUserApi();
  if (auth.response) return auth.response;
  const user = auth.user;
  if (!user) return errorResponse("Unauthorized", 401);

  const { id } = await params;
  const access = await getOrderAccess(user, id);
  if (access.status === "not_found") return errorResponse("Order not found", 404);
  if (access.status === "forbidden") return errorResponse("Forbidden", 403);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }
  const record = (body ?? {}) as Record<string, unknown>;
  const enabled = record.is_public_share_enabled === true;
  const slug =
    typeof record.public_slug === "string" && record.public_slug.trim()
      ? record.public_slug.trim()
      : access.order.publicSlug ?? id.slice(0, 8);

  const db = getDb();
  await db
    .update(orders)
    .set({ isPublicShareEnabled: enabled, publicSlug: slug })
    .where(eq(orders.id, id));

  await writeAuditLog({
    actorId: user.id,
    actorRole: user.role,
    action: "order.share.toggle",
    targetType: "order",
    targetId: id,
    metadata: { enabled, slug },
  });

  return jsonResponse({ id, is_public_share_enabled: enabled, public_slug: slug }, 200);
}
