"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { headers } from "next/headers";

import { createSession } from "@/lib/auth/session";
import { DUMMY_PASSWORD_HASH, verifyPassword } from "@/lib/auth/password";
import { getDb } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import { isLoginAttemptAllowed } from "@/lib/security/login-rate-limit";

type LoginState = { error: string } | null;

function resolveNext(value: FormDataEntryValue | null): string {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return "/dashboard";
  try {
    const base = "https://chiptrakk.invalid";
    const url = new URL(raw, base);
    if (url.origin !== base) return "/dashboard";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/dashboard";
  }
}

export async function login(
  _prevState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = resolveNext(formData.get("next"));

  if (!email || !password) return { error: "Enter your email and password." };
  if (email.length > 254 || password.length > 1024) {
    return { error: "Invalid email or password." };
  }

  const requestHeaders = await headers();
  const clientIp =
    requestHeaders.get("cf-connecting-ip") ??
    requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";

  if (!(await isLoginAttemptAllowed(email, clientIp))) {
    return { error: "Too many sign-in attempts. Please try again later." };
  }

  const [user] = await getDb()
    .select({
      id: users.id,
      email: users.email,
      role: users.role,
      tokenVersion: users.tokenVersion,
      passwordHash: users.passwordHash,
      status: users.status,
      deletedAt: users.deletedAt,
      emailVerifiedAt: users.emailVerifiedAt,
    })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  const isValid = verifyPassword(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);

  if (!user || !isValid || user.status !== "active" || user.deletedAt !== null) {
    return { error: "Invalid email or password." };
  }
  const ownerPortal = formData.get("ownerPortal") === "true";
  const host = (requestHeaders.get("host") ?? "").split(":")[0].toLowerCase();
  const isOwnerHost = host === "ctglobal.chiptrakk.com";

  if (ownerPortal && !isOwnerHost) {
    return { error: "This owner sign-in page is not available on this website." };
  }
  if (isOwnerHost && (!ownerPortal || user.role !== "owner")) {
    return { error: "Invalid email or password." };
  }
  if (ownerPortal && user.role !== "owner") {
    return { error: "Invalid email or password." };
  }
  if (!user.emailVerifiedAt) {
    return { error: "Please verify your email address before signing in." };
  }

  await createSession(user.id, user.tokenVersion);
  redirect(ownerPortal ? "/admin" : next);
}
