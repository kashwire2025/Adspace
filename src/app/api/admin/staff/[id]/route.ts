import { eq, sql } from "drizzle-orm";

import { requireUserApi } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { staffAssignments, users, type AllowedTask } from "@/lib/db/schema";
import { bumpTokenVersion } from "@/lib/auth/session";
import { writeAuditLog } from "@/lib/admin/audit";
import { assertNotSelfModification } from "@/lib/admin/guards";
import { errorResponse, jsonResponse } from "@/lib/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

const VALID_TASKS: AllowedTask[] = [
  "review_orders",
  "launch_campaigns",
  "settle_refunds",
];

export async function PATCH(request: Request, { params }: RouteContext): Promise<Response> {
  const auth = await requireUserApi();
  if (auth.response) return auth.response;
  const user = auth.user;
  if (!user) return errorResponse("Unauthorized", 401);

  const { id } = await params;
  const db = getDb();
  const [target] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!target) return errorResponse("User not found", 404);
  if (target.role === "owner") {
    await writeAuditLog({ actorId: user.id, actorRole: user.role, action: "staff.delete.forbidden", targetType: "user", targetId: id, metadata: { reason: "CANNOT_MODIFY_OWNER_ACCOUNT" } });
    return errorResponse("CANNOT_MODIFY_OWNER_ACCOUNT", 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }
  const record = (body ?? {}) as Record<string, unknown>;
  const attempted: Record<string, unknown> = {};
  if ("role" in record) attempted.role = record.role;
  if ("status" in record) attempted.status = record.status;
  if ("allowed_tasks" in record) attempted.allowed_tasks = record.allowed_tasks;

  // Non-owners may never modify their own role/status/tasks; any non-owner
  // attempt is rejected with 403 and an audit record.
  const guard = await assertNotSelfModification({
    actorId: user.id,
    actorRole: user.role,
    targetId: id,
    action: "staff.update",
    attempted,
  });
  if (!guard.ok) {
    return errorResponse(guard.error, guard.status);
  }

  // Only owners may apply these changes.
  if (user.role !== "owner") {
    return errorResponse("Forbidden", 403);
  }

  const updates: Partial<typeof users.$inferInsert> = {};
  if (record.role === "admin" || record.role === "staff" || record.role === "user") {
    updates.role = record.role;
  }
  if (record.status === "active" || record.status === "suspended") {
    updates.status = record.status;
  }

  if (Object.keys(updates).length > 0) {
    await db.update(users).set({
      ...updates,
      ...(record.status === "active" || record.status === "suspended") && record.status !== target.status
        ? { tokenVersion: sql`${users.tokenVersion} + 1` }
        : {},
    }).where(eq(users.id, id));
  }

  if (Array.isArray(record.allowed_tasks)) {
    const tasks = (record.allowed_tasks as unknown[]).filter((t): t is AllowedTask =>
      VALID_TASKS.includes(t as AllowedTask),
    );
    const [assignment] = await db
      .select()
      .from(staffAssignments)
      .where(eq(staffAssignments.userId, id))
      .limit(1);
    if (assignment) {
      await db
        .update(staffAssignments)
        .set({ allowedTasks: tasks })
        .where(eq(staffAssignments.userId, id));
    } else {
      await db.insert(staffAssignments).values({
        userId: id,
        assignedByOwnerId: user.id,
        allowedTasks: tasks,
        locked: true,
      });
    }
  }

  await writeAuditLog({
    actorId: user.id,
    actorRole: user.role,
    action: "staff.update",
    targetType: "user",
    targetId: id,
    metadata: { attempted },
  });

  return jsonResponse({ id, updated: true }, 200);
}

export async function DELETE(_request: Request, { params }: RouteContext): Promise<Response> {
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
    await writeAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: "staff.delete.forbidden",
      targetType: "user",
      targetId: id,
      metadata: { reason: "CANNOT_MODIFY_OWNER_ACCOUNT" },
    });
    return errorResponse("CANNOT_MODIFY_OWNER_ACCOUNT", 403);
  }

  await db
    .update(users)
    .set({
      status: "deleted",
      name: "Deleted user",
      email: `deleted-${id}@deleted.local`,
      deletedAt: new Date(),
    })
    .where(eq(users.id, id));
  await bumpTokenVersion(id);

  await writeAuditLog({
    actorId: user.id,
    actorRole: user.role,
    action: "staff.delete",
    targetType: "user",
    targetId: id,
    metadata: { previousEmail: target.email, previousName: target.name },
  });

  return jsonResponse({ id, deleted: true }, 200);
}