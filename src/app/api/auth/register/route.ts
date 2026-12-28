import { and, eq, isNull } from "drizzle-orm";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";

import { getWebhookDb } from "@/lib/db/transaction-client";
import { emailVerificationTokens, users } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { sendTransactionalEmail } from "@/lib/email/brevo";
import { isLoginAttemptAllowed } from "@/lib/security/login-rate-limit";
import { errorResponse, jsonResponse } from "@/lib/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const registrationSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(12).max(128),
  termsAccepted: z.literal(true),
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
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) {
    return errorResponse("Invalid request origin", 403);
  }

  if (!process.env.BREVO_API_KEY?.trim() || !process.env.EMAIL_FROM_ADDRESS?.trim()) {
    return errorResponse("Account registration is temporarily unavailable because email verification is not configured.", 503);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  const parsed = registrationSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("Enter a valid name, email, password of at least 12 characters, and accept the terms.", 422);
  }

  const forwardedIp = request.headers.get("cf-connecting-ip")
    ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    ?? "unknown";

  if (!(await isLoginAttemptAllowed(parsed.data.email, forwardedIp))) {
    return errorResponse("Too many attempts. Please try again later.", 429);
  }

  const db = getWebhookDb();
  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");
  let createdUserId: string;

  try {
    const created = await db.transaction(async (tx) => {
      const [user] = await tx.insert(users).values({
        name: parsed.data.name,
        email: parsed.data.email,
        passwordHash: hashPassword(parsed.data.password),
        role: "user",
        status: "active",
        emailVerifiedAt: null,
      }).returning({ id: users.id });

      if (!user) throw new Error("Registration insert returned no user");

      await tx.insert(emailVerificationTokens).values({
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      });
      return user;
    });
    createdUserId = created.id;
  } catch (error) {
    // Do not reveal whether an address is already registered, but do not mask
    // database outages or unexpected failures as successful registration.
    const databaseCode =
      typeof error === "object" && error !== null && "code" in error
        ? String((error as { code?: unknown }).code)
        : "";
    if (databaseCode === "23505") {
      return jsonResponse({
        message: "If this email address can be registered, a verification email will arrive shortly.",
      }, 202);
    }
    console.error("Registration database operation failed", error instanceof Error ? error.name : "unknown");
    return errorResponse("We could not create your account right now. Please try again later.", 500);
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
      subject: "Verify your Adspace email",
      htmlContent: `<p>Hello ${safeName},</p><p>Confirm your email address to finish creating your Adspace account.</p><p><a href="${safeUrl}">Verify email address</a></p><p>This link expires in one hour. If you did not create this account, you can ignore this message.</p>`,
      textContent: `Hello ${parsed.data.name},\n\nVerify your Adspace email: ${verificationUrl.toString()}\n\nThis link expires in one hour. If you did not create this account, ignore this message.`,
    });

    if (!emailResult.ok) throw new Error("Verification email could not be delivered");
  } catch (error) {
    // Remove only this newly-created, still-unverified account and its token.
    // No usable account is left behind when email delivery fails.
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
      console.error("Registration rollback cleanup failed", cleanupError);
    }
    console.error("Registration verification email failed", error instanceof Error ? error.message : "unknown");
    return errorResponse("We could not send the verification email. Please try again later.", 503);
  }

  return jsonResponse({
    message: "If this email address can be registered, a verification email will arrive shortly.",
  }, 202);
}
