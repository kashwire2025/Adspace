import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";

import { requireUserApi } from "@/lib/auth/session";
import { getWebhookDb } from "@/lib/db/transaction-client";
import { auditLogs, users } from "@/lib/db/schema";
import { errorResponse, jsonResponse } from "@/lib/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

const updateSchema = z.object({
  status: z.enum(["active", "suspended"]),
});

export async function PATCH(request: Request, { params }: RouteContext): Promise<Response> {
  const auth = await requireUserApi();
  if (auth.response) return auth.response;
  const actor = auth.user;
  if (!actor || actor.role !== "owner") return errorResponse("Forbidden", 403);

  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) {
    return errorResponse("Invalid request origin", 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return errorResponse("Choose a valid customer account status.", 422);

  const { id } = await params;
  const db = getWebhookDb();
  const result = await db.transaction(async (tx) => {
    const [target] = await tx
      .select({ id: users.id, status: users.status, role: users.role })
      .from(users)
      .where(and(eq(users.id, id), isNull(users.deletedAt)))
      .limit(1);

    if (!target || target.role !== "user") return { kind: "not_found" as const };
    if (target.status === parsed.data.status) {
      return { kind: "unchanged" as const, status: target.status };
    }

    await tx
      .update(users)
      .set({
        status: parsed.data.status,
        tokenVersion: sql`${users.tokenVersion} + 1`,
      })
      .where(eq(users.id, id));

    await tx.insert(auditLogs).values({
      actorId: actor.id,
      actorRoleSnapshot: actor.role,
      targetType: "user",
      targetId: id,
      action: parsed.data.status === "suspended" ? "customer.suspend" : "customer.restore",
      metadataJson: { previousStatus: target.status, status: parsed.data.status },
    });

    return { kind: "updated" as const, status: parsed.data.status };
  });

  if (result.kind === "not_found") return errorResponse("Customer account not found.", 404);
  return jsonResponse({ id, status: result.status, updated: result.kind === "updated" }, 200);
}
