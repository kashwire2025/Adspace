import { eq } from "drizzle-orm";

import { requireUserApi } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { orders } from "@/lib/db/schema";
import { getOrderAccess } from "@/lib/api/orders-access";
import { hasStaffTask } from "@/lib/auth/session";
import {
  allowedNextStatuses,
  isAllowedTransition,
  requiredTasksFor,
} from "@/lib/api/transitions";
import { writeAuditLog } from "@/lib/admin/audit";
import { errorResponse, jsonResponse } from "@/lib/api/http";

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

  const order = access.order;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }
  const to = (body as Record<string, unknown>)?.to;
  if (typeof to !== "string") return errorResponse("Missing target status", 422);

  if (!isAllowedTransition(order.status, to as never)) {
    return errorResponse(`Transition ${order.status} -> ${to} is not allowed`, 409);
  }

  // Task scoping for non-owner/admin staff.
  if (user.role === "staff") {
    const tasks = requiredTasksFor(order.status, to as never);
    const allowed = await Promise.all(tasks.map((t) => hasStaffTask(user, t as never)));
    if (!allowed.some(Boolean)) {
      await writeAuditLog({
        actorId: user.id,
        actorRole: user.role,
        action: "order.transition.forbidden",
        targetType: "order",
        targetId: id,
        metadata: { from: order.status, to, reason: "missing_task" },
      });
      return errorResponse("Forbidden", 403);
    }
  }

  const db = getDb();
  await db
    .update(orders)
    .set({ status: to as never })
    .where(eq(orders.id, id));

  await writeAuditLog({
    actorId: user.id,
    actorRole: user.role,
    action: "order.transition",
    targetType: "order",
    targetId: id,
    metadata: { from: order.status, to },
  });

  return jsonResponse({ id, status: to }, 200);
}