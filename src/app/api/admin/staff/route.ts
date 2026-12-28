import { eq } from "drizzle-orm";

import { requireUserApi } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { staffAssignments, users, type AllowedTask } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { writeAuditLog } from "@/lib/admin/audit";
import { errorResponse, jsonResponse } from "@/lib/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_TASKS: AllowedTask[] = [
  "review_orders",
  "launch_campaigns",
  "settle_refunds",
];

export async function POST(request: Request): Promise<Response> {
  const auth = await requireUserApi();
  if (auth.response) return auth.response;
  const user = auth.user;
  if (!user) return errorResponse("Unauthorized", 401);
  if (user.role !== "owner") {
    return errorResponse("Forbidden", 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }
  const record = (body ?? {}) as Record<string, unknown>;

  const email = typeof record.email === "string" ? record.email.trim().toLowerCase() : "";
  const name = typeof record.name === "string" ? record.name.trim() : "";
  const password = typeof record.password === "string" ? record.password : "";
  const role = record.role === "admin" ? "admin" : record.role === "staff" ? "staff" : null;
  const tasks = Array.isArray(record.allowed_tasks)
    ? (record.allowed_tasks as unknown[]).filter((t): t is AllowedTask =>
        VALID_TASKS.includes(t as AllowedTask),
      )
    : [];

  if (!email || !name || !password || !role) {
    return errorResponse("email, name, password, and role (admin|staff) are required", 422);
  }
  if (password.length < 12) {
    return errorResponse("Password must be at least 12 characters", 422);
  }

  const db = getDb();
  const passwordHash = hashPassword(password);

  const [created] = await db
    .insert(users)
    .values({
      email,
      name,
      role,
      status: "active",
      tokenVersion: 1,
      passwordHash,
    })
    .returning({ id: users.id, email: users.email });

  if (!created) return errorResponse("User creation failed", 500);

  if (role === "staff") {
    await db.insert(staffAssignments).values({
      userId: created.id,
      assignedByOwnerId: user.id,
      allowedTasks: tasks,
      locked: true,
    });
  }

  await writeAuditLog({
    actorId: user.id,
    actorRole: user.role,
    action: "staff.provision",
    targetType: "user",
    targetId: created.id,
    metadata: { role, allowed_tasks: tasks },
  });

  return jsonResponse({ id: created.id, email: created.email, role }, 201);
}