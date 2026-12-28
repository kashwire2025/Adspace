import { eq } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";

import { requireUserApi } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { platformConfigs } from "@/lib/db/schema";
import { writeAuditLog } from "@/lib/admin/audit";
import { errorResponse, jsonResponse } from "@/lib/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ key: string }> };

export async function PATCH(request: Request, { params }: RouteContext): Promise<Response> {
  const auth = await requireUserApi();
  if (auth.response) return auth.response;
  const user = auth.user;
  if (!user) return errorResponse("Unauthorized", 401);
  if (user.role !== "owner") {
    await writeAuditLog({
      actorId: user.id,
      actorRole: user.role,
      action: "platform.toggle.forbidden",
      targetType: "platform_config",
      targetId: (await params).key,
      metadata: { reason: "non_owner" },
    });
    return errorResponse("Forbidden", 403);
  }

  const { key } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }
  const isActive =
    typeof body === "object" && body !== null
      ? (body as Record<string, unknown>).is_active
      : undefined;
  if (typeof isActive !== "boolean") {
    return errorResponse("is_active must be a boolean", 422);
  }

  const db = getDb();
  const [platform] = await db
    .select()
    .from(platformConfigs)
    .where(eq(platformConfigs.platformKey, key))
    .limit(1);
  if (!platform) return errorResponse("Platform not found", 404);

  await db
    .update(platformConfigs)
    .set({ isActive, updatedBy: user.id })
    .where(eq(platformConfigs.platformKey, key));

  await writeAuditLog({
    actorId: user.id,
    actorRole: user.role,
    action: "platform.toggle",
    targetType: "platform_config",
    targetId: key,
    metadata: { is_active: isActive, previous: platform.isActive },
  });

  revalidateTag("platforms", "max");
  revalidatePath("/campaigns/new");
  revalidatePath("/dashboard");

  return jsonResponse({ platform_key: key, is_active: isActive }, 200);
}