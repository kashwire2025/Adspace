import "server-only";

import { writeAuditLog } from "./audit";

export type GuardResult = { ok: true } | { ok: false; status: 403; error: string };

/**
 * Owner supremacy: only an owner may modify another user's role, status,
 * allowed tasks, or reassign locked tasks. Non-owners (including admins and
 * staff) attempting to do so are rejected with 403 and an audit record.
 */
export async function assertOwnerSupremacy(input: {
  actorId: string;
  actorRole: string;
  targetId: string;
  action: string;
  attempted: Record<string, unknown>;
}): Promise<GuardResult> {
  if (input.actorRole !== "owner") {
    await writeAuditLog({
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: `${input.action}.forbidden`,
      targetType: "user",
      targetId: input.targetId,
      metadata: { attempted: input.attempted, reason: "non_owner" },
    });
    return { ok: false, status: 403, error: "Forbidden" };
  }
  return { ok: true };
}

/**
 * A non-owner may never edit their own role, allowed_tasks, status, or
 * override/reassign tasks locked to them.
 */
export async function assertNotSelfModification(input: {
  actorId: string;
  actorRole: string;
  targetId: string;
  action: string;
  attempted: Record<string, unknown>;
}): Promise<GuardResult> {
  if (input.actorRole !== "owner" && input.actorId === input.targetId) {
    await writeAuditLog({
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: `${input.action}.forbidden`,
      targetType: "user",
      targetId: input.targetId,
      metadata: { attempted: input.attempted, reason: "self_modification" },
    });
    return { ok: false, status: 403, error: "Forbidden" };
  }
  return assertOwnerSupremacy(input);
}
export async function assertNotOwnerTarget(input: {
  actorId: string;
  actorRole: string;
  targetId: string;
  targetRole: string;
  action: string;
}): Promise<GuardResult> {
  if (input.targetRole === "owner") {
    await writeAuditLog({
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: `${input.action}.forbidden`,
      targetType: "user",
      targetId: input.targetId,
      metadata: { reason: "CANNOT_MODIFY_OWNER_ACCOUNT" },
    });
    return { ok: false, status: 403, error: "CANNOT_MODIFY_OWNER_ACCOUNT" };
  }
  return { ok: true };
}
