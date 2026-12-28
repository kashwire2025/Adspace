import "server-only";

import { getDb } from "@/lib/db/client";
import { auditLogs } from "@/lib/db/schema";

export async function writeAuditLog(input: {
  actorId: string | null;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await getDb()
    .insert(auditLogs)
    .values({
      actorId: input.actorId,
      actorRoleSnapshot: input.actorRole,
      targetType: input.targetType,
      targetId: input.targetId,
      action: input.action,
      metadataJson: input.metadata ?? {},
    });
}