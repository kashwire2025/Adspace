import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";

import { getDb } from "../db/client";
import {
  staffAssignments,
  users,
  type AllowedTask,
  type UserRole,
  type UserStatus,
} from "../db/schema";
import { getSessionSecret } from "../env";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  signSession,
  verifySessionToken,
  type SessionClaims,
} from "./session-token";

export { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS };

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  country: string | null;
  role: UserRole;
  status: UserStatus;
  tokenVersion: number;
  createdAt: Date;
  deletedAt: Date | null;
};

export class AuthorizationError extends Error {
  readonly status = 403;

  constructor(message = "You do not have permission to perform this action.") {
    super(message);
    this.name = "AuthorizationError";
  }
}

const cookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
} as const;

async function readSession(): Promise<SessionClaims | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE)?.value;
  if (!raw) {
    return null;
  }

  return verifySessionToken(raw, getSessionSecret());
}

/** Creates an httpOnly, Secure, SameSite=Lax session cookie. Call from a server action/route. */
export async function createSession(
  userId: string,
  tokenVersion: number,
): Promise<void> {
  const now = Math.floor(Date.now() / 1000);
  const claims: SessionClaims = {
    sub: userId,
    tv: tokenVersion,
    iat: now,
    exp: now + SESSION_MAX_AGE_SECONDS,
  };

  const value = await signSession(claims, getSessionSecret());

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, value, {
    ...cookieOptions,
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

/** Clears the session cookie. Call from a server action/route. */
export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

/**
 * Resolves the current user from the session cookie and re-checks the database
 * on every request: status must be active, and the cookie's token_version must
 * match the user's token_version (so suspension/deletion/password changes
 * invalidate all sessions immediately).
 */
export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const claims = await readSession();
  if (!claims) {
    return null;
  }

  const rows = await getDb()
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      country: users.country,
      role: users.role,
      status: users.status,
      tokenVersion: users.tokenVersion,
      createdAt: users.createdAt,
      deletedAt: users.deletedAt,
    })
    .from(users)
    .where(eq(users.id, claims.sub))
    .limit(1);

  const user = rows[0];
  if (!user) {
    return null;
  }

  if (user.status !== "active" || user.deletedAt !== null) {
    return null;
  }

  if (user.tokenVersion !== claims.tv) {
    return null;
  }

  return user;
});

/** Server-component guard: redirects to /login when unauthenticated. */
export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

/** Route-handler guard: returns a 401 Response when unauthenticated. */
export async function requireUserApi():
  Promise<{ user: AuthUser; response: null } | { user: null; response: Response }> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      response: Response.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  return { user, response: null };
}

const ROLE_HIERARCHY: Record<UserRole, number> = {
  owner: 4,
  admin: 3,
  staff: 2,
  user: 1,
};

export function hasAtLeastRole(user: AuthUser, minimum: UserRole): boolean {
  return ROLE_HIERARCHY[user.role] >= ROLE_HIERARCHY[minimum];
}

export function requireRole(user: AuthUser, minimum: UserRole): AuthUser {
  if (!hasAtLeastRole(user, minimum)) {
    throw new AuthorizationError("Your role does not allow this action.");
  }
  return user;
}

/**
 * Staff permissions are enforced through staff_assignments. Owners/admins are
 * privileged; staff must have an unlocked assignment containing the task.
 */
export async function hasStaffTask(
  user: AuthUser,
  task: AllowedTask,
): Promise<boolean> {
  if (user.role === "owner" || user.role === "admin") {
    return true;
  }

  if (user.role !== "staff") {
    return false;
  }

  const assignments = await getDb()
    .select({
      allowedTasks: staffAssignments.allowedTasks,
      locked: staffAssignments.locked,
    })
    .from(staffAssignments)
    .where(eq(staffAssignments.userId, user.id));

  return assignments.some(
    (assignment) => !assignment.locked && assignment.allowedTasks.includes(task),
  );
}

export async function assertStaffTask(
  user: AuthUser,
  task: AllowedTask,
): Promise<AuthUser> {
  if (!(await hasStaffTask(user, task))) {
    throw new AuthorizationError("You do not have permission to perform this action.");
  }
  return user;
}

/** Increments token_version, invalidating all existing sessions for the user. */
export async function bumpTokenVersion(userId: string): Promise<number> {
  const rows = await getDb()
    .update(users)
    .set({ tokenVersion: sql`${users.tokenVersion} + 1` })
    .where(eq(users.id, userId))
    .returning({ tokenVersion: users.tokenVersion });

  const next = rows[0]?.tokenVersion;
  if (next === undefined) {
    throw new Error("User not found while rotating token version.");
  }
  return next;
}
