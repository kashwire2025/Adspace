import "server-only";

import { createHash } from "node:crypto";
import { getCloudflareContext } from "@opennextjs/cloudflare";

type RateLimitBinding = {
  limit(options: { key: string }): Promise<{ success: boolean }>;
};

type LoginRateLimitEnv = {
  LOGIN_IP_LIMITER?: RateLimitBinding;
  LOGIN_EMAIL_LIMITER?: RateLimitBinding;
};

function digest(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/**
 * Cloudflare's native rate-limit binding is a low-latency, per-location
 * mitigation. It is intentionally applied before the user lookup so valid and
 * invalid credentials consume the same budget and account existence is not
 * revealed by the limiter.
 */
export async function isLoginAttemptAllowed(
  email: string,
  clientIp: string,
): Promise<boolean> {
  let env: LoginRateLimitEnv;

  try {
    env = getCloudflareContext().env as unknown as LoginRateLimitEnv;
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      // Local Node-based tests/dev may not have a Workers request context.
      return true;
    }
    console.error("Login rate limiter context unavailable", error);
    return false;
  }

  const ipLimiter = env.LOGIN_IP_LIMITER;
  const emailLimiter = env.LOGIN_EMAIL_LIMITER;
  if (!ipLimiter || !emailLimiter) {
    console.error("Login rate limiter bindings are not configured");
    return process.env.NODE_ENV !== "production";
  }

  try {
    const [ipResult, emailResult] = await Promise.all([
      ipLimiter.limit({ key: digest(clientIp) }),
      emailLimiter.limit({ key: digest(email) }),
    ]);
    return ipResult.success && emailResult.success;
  } catch (error) {
    // Fail closed in production if the protection service is unavailable.
    console.error("Login rate limiter request failed", error);
    return process.env.NODE_ENV !== "production";
  }
}


type ContactRateLimitEnv = {
  CONTACT_IP_LIMITER?: RateLimitBinding;
  CONTACT_EMAIL_LIMITER?: RateLimitBinding;
};

/** Separate limits prevent contact-form traffic from consuming login budgets. */
export async function isContactSubmissionAllowed(email: string, clientIp: string): Promise<boolean> {
  let env: ContactRateLimitEnv;
  try {
    env = getCloudflareContext().env as unknown as ContactRateLimitEnv;
  } catch (error) {
    if (process.env.NODE_ENV !== "production") return true;
    console.error("Contact rate limiter context unavailable", error);
    return false;
  }

  if (!env.CONTACT_IP_LIMITER || !env.CONTACT_EMAIL_LIMITER) {
    console.error("Contact rate limiter bindings are not configured");
    return process.env.NODE_ENV !== "production";
  }

  try {
    const [ipResult, emailResult] = await Promise.all([
      env.CONTACT_IP_LIMITER.limit({ key: digest(clientIp) }),
      env.CONTACT_EMAIL_LIMITER.limit({ key: digest(email) }),
    ]);
    return ipResult.success && emailResult.success;
  } catch (error) {
    console.error("Contact rate limiter request failed", error);
    return process.env.NODE_ENV !== "production";
  }
}
