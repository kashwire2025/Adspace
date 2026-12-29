import { and, eq, isNull } from "drizzle-orm";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";

import { requireUserApi } from "@/lib/auth/session";
import { getWebhookDb } from "@/lib/db/transaction-client";
import { emailVerificationTokens, staffAssignments, users, type AllowedTask } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { sendTransactionalEmail } from "@/lib/email/brevo";
import { writeAuditLog } from "@/lib/admin/audit";
import { errorResponse, jsonResponse } from "@/lib/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_TASKS: AllowedTask[] = [
  "review_orders",
  "launch_campaigns",
  "settle_refunds",
];

const staffSchema = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  name: z.string().trim().min(1).max(80),
  password: z.string().min(12).max(128),
  role: z.enum(["admin", "staff"]),
  allowed_tasks: z.array(z.enum(VALID_TASKS)).max(VALID_TASKS.length).optional().default([]),
});

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character] ?? character);
}

export async function POST(request: Request): Promise<Response> {
  const auth = await requireUserApi();
  if (auth.response) return auth.response;
  const user = auth.user;
  if (!user) return errorResponse("Unauthorized", 401);
  if (user.role !== "owner") return errorResponse("Forbidden", 403);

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

  const parsed = staffSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("Enter a valid name, email, role, and password of at least 12 characters.", 422);
  }

  const db = getWebhookDb();
  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");
  let createdUserId: string;

  try {
    const created = await db.transaction(async (tx) => {
      const [account] = await tx.insert(users).values({
        email: parsed.data.email,
        name: parsed.data.name,
        role: parsed.data.role,
        status: "active",
        tokenVersion: 1,
        emailVerifiedAt: null,
        passwordHash: hashPassword(parsed.data.password),
      }).returning({ id: users.id, email: users.email });

      if (!account) throw new Error("Staff account insert returned no user");

      if (parsed.data.role === "staff") {
        await tx.insert(staffAssignments).values({
          userId: account.id,
          assignedByOwnerId: user.id,
          allowedTasks: parsed.data.allowed_tasks,
          locked: true,
        });
      }

      await tx.insert(emailVerificationTokens).values({
        userId: account.id,
        tokenHash,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      });

      return account;
    });
    createdUserId = created.id;
  } catch (error) {
    const databaseCode =
      typeof error === "object" && error !== null && "code" in error
        ? String((error as { code?: unknown }).code)
        : "";
    if (databaseCode === "23505") {
      return errorResponse("An account with this email already exists.", 409);
    }
    console.error("Staff account creation failed", error instanceof Error ? error.name : "unknown");
    return errorResponse("Staff account could not be created.", 500);
  }

  try {
    const configuredBase = process.env.APP_BASE_URL?.trim() || new URL(request.url).origin;
    const baseUrl = new URL(configuredBase);
    if (baseUrl.protocol !== "https:" && baseUrl.hostname !== "localhost") {
      throw new Error("APP_BASE_URL must use HTTPS");
    }
    const verificationUrl = new URL("/verify-email", baseUrl);
    verificationUrl.searchParams.set("token", rawToken);
    const safeName = escapeHtml(parsed.data.name);
    const safeUrl = escapeHtml(verificationUrl.toString());

    const emailResult = await sendTransactionalEmail({
      to: { email: parsed.data.email, name: parsed.data.name },
      subject: "Your Adspace team account",
      htmlContent: `<p>Hello ${safeName},</p><p>An Adspace owner created a team account for you. Verify your email address to activate sign-in.</p><p><a href="${safeUrl}">Verify email address</a></p><p>This link expires in one hour. Contact your Adspace owner if you were not expecting this invitation.</p>`,
      textContent: `Hello ${parsed.data.name},\n\nAn Adspace owner created a team account for you. Verify your email address to activate sign-in: ${verificationUrl.toString()}\n\nThis link expires in one hour. Contact your Adspace owner if you were not expecting this invitation.`,
    });
    if (!emailResult.ok) throw new Error("Verification email could not be delivered");
  } catch (error) {
    try {
      await db.transaction(async (tx) => {
        await tx.delete(emailVerificationTokens).where(and(
          eq(emailVerificationTokens.userId, createdUserId),
          eq(emailVerificationTokens.tokenHash, tokenHash),
        ));
        await tx.delete(users).where(and(
          eq(users.id, createdUserId),
          isNull(users.emailVerifiedAt),
        ));
      });
    } catch (cleanupError) {
      console.error("Staff account rollback cleanup failed", cleanupError);
    }
    console.error("Staff verification email failed", error instanceof Error ? error.message : "unknown");
    return errorResponse("The account was not activated because its verification email could not be sent.", 503);
  }

  await writeAuditLog({
    actorId: user.id,
    actorRole: user.role,
    action: "staff.provision",
    targetType: "user",
    targetId: createdUserId,
    metadata: { role: parsed.data.role, allowed_tasks: parsed.data.allowed_tasks },
  });

  return jsonResponse({
    id: createdUserId,
    email: parsed.data.email,
    role: parsed.data.role,
    verification_required: true,
  }, 201);
}
