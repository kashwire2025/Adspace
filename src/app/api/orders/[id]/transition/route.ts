import { and, eq } from "drizzle-orm";

import { requireUserApi, hasStaffTask } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { orders } from "@/lib/db/schema";
import { getOrderAccess } from "@/lib/api/orders-access";
import {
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

  // Customers may view their orders, but must never control review, launch,
  // rejection, pause, or settlement lifecycle states.
  if (user.role !== "owner" && user.role !== "admin" && user.role !== "staff") {
    return errorResponse("Forbidden", 403);
  }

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
  const to = (body as Record<string, unknown> | null)?.to;
  if (typeof to !== "string") return errorResponse("Missing target status", 422);

  // Refund settlement must run through the dedicated financial endpoint,
  // which validates spend and calculates the refund atomically.
  if (order.status === "paused_pending_settlement") {
    return errorResponse("Use the settlement endpoint for refund transitions", 403);
  }

  if (!isAllowedTransition(order.status, to as never)) {
    return errorResponse(`Transition ${order.status} -> ${to} is not allowed`, 409);
  }

  if (user.role === "staff") {
    const tasks = requiredTasksFor(order.status, to as never);
    const allowed = await Promise.all(
      tasks.map((task) => hasStaffTask(user, task as Parameters<typeof hasStaffTask>[1])),
    );
    if (!allowed.every(Boolean)) {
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

  // Compare-and-set prevents stale reads or concurrent requests from applying
  // a transition against a state that has already changed.
  const [updated] = await getDb()
    .update(orders)
    .set({ status: to as never })
    .where(and(eq(orders.id, id), eq(orders.status, order.status)))
    .returning({ id: orders.id });

  if (!updated) return errorResponse("Order status changed; refresh and retry", 409);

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
