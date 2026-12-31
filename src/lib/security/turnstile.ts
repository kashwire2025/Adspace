import "server-only";

type TurnstileResponse = {
  success: boolean;
  hostname?: string;
  action?: string;
  "error-codes"?: string[];
};

const ALLOWED_HOSTNAMES = new Set([
  "adspace.happysportnews.workers.dev",
  "a8056a24-adspace.happysportnews.workers.dev",
  "security-fixes-adspace.happysportnews.workers.dev",
]);

export async function verifyTurnstileToken(
  token: unknown,
  expectedAction: "signup" | "campaign_publish" | "hosted_ad_publish" | "contact",
  remoteIp?: string,
  expectedHostname?: string,
): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret || typeof token !== "string" || token.length < 10 || token.length > 2_048) {
    return false;
  }

  const body = new URLSearchParams({ secret, response: token });
  if (remoteIp && remoteIp !== "unknown") body.set("remoteip", remoteIp);

  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) return false;
    const result = await response.json() as TurnstileResponse;
    const hostnameAllowed = typeof result.hostname === "string"
      && (expectedHostname
        ? result.hostname === expectedHostname
        : ALLOWED_HOSTNAMES.has(result.hostname));
    return result.success === true && hostnameAllowed && result.action === expectedAction;
  } catch (error) {
    console.error("Turnstile verification failed", error instanceof Error ? error.name : "unknown");
    return false;
  }
}
