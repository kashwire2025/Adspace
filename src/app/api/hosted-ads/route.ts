import { z } from "zod";
import { requireUserApi } from "@/lib/auth/session";
import { getWebhookDb } from "@/lib/db/transaction-client";
import { hostedAds } from "@/lib/db/schema";
import { errorResponse, jsonResponse } from "@/lib/api/http";
import { HOSTED_AD_CATEGORIES, calculateHostedAdPrice } from "@/lib/hosted-ads/pricing";
import { screenHostedAd } from "@/lib/hosted-ads/screening";
import { assertResolvablePublicDestinationUrl } from "@/lib/security/destination";
import { verifyTurnstileToken } from "@/lib/security/turnstile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const categoryIds = HOSTED_AD_CATEGORIES.map((item) => item.id);
const schema = z.object({
  title: z.string().trim().min(5).max(90),
  description: z.string().trim().min(20).max(1200),
  destination_url: z.string().trim().min(8).max(2048),
  creative_url: z.string().trim().url().max(2048),
  categories: z.array(z.enum(categoryIds as [string, ...string[]])).min(1).max(5).refine((items) => new Set(items).size === items.length),
  duration_days: z.union([z.literal(14), z.literal(30)]),
  terms_accepted: z.literal(true),
  turnstileToken: z.string().min(10).max(2048),
});

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const selected = url.searchParams.getAll("category");
  if (selected.some((id) => !categoryIds.includes(id))) return errorResponse("Invalid category filter", 400);
  const db = getWebhookDb();
  const now = new Date();
  const rows = await db.select({
    id: hostedAds.id, title: hostedAds.title, description: hostedAds.description,
    destinationUrl: hostedAds.destinationUrl, creativeUrl: hostedAds.creativeUrl,
    categories: hostedAds.categories, publishedAt: hostedAds.publishedAt, expiresAt: hostedAds.expiresAt,
  }).from(hostedAds).where(
    selected.length ? (await import("drizzle-orm")).and(
      (await import("drizzle-orm")).eq(hostedAds.status, "published"),
      (await import("drizzle-orm")).gt(hostedAds.expiresAt, now),
      (await import("drizzle-orm")).sql`${hostedAds.categories} \?| array[${(await import("drizzle-orm")).sql.join(selected.map((id) => (await import("drizzle-orm")).sql`${id}`), (await import("drizzle-orm")).sql`,`)}]`
    ) : (await import("drizzle-orm")).and(
      (await import("drizzle-orm")).eq(hostedAds.status, "published"),
      (await import("drizzle-orm")).gt(hostedAds.expiresAt, now)
    )
  ).orderBy((await import("drizzle-orm")).desc(hostedAds.publishedAt)).limit(100);
  return jsonResponse({ items: rows });
}

export async function POST(request: Request): Promise<Response> {
  const auth = await requireUserApi();
  if (auth.response) return auth.response;
  if (!auth.user) return errorResponse("Unauthorized", 401);
  if (request.headers.get("origin") !== new URL(request.url).origin) return errorResponse("Invalid request origin", 403);
  let body: unknown;
  try { body = await request.json(); } catch { return errorResponse("Invalid JSON body", 400); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return errorResponse("Invalid hosted ad details", 422, parsed.error.issues);
  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  if (!(await verifyTurnstileToken(parsed.data.turnstileToken, "hosted_ad_publish", ip))) return errorResponse("Security verification failed. Please try again.", 403);
  let destination: URL;
  try { destination = await assertResolvablePublicDestinationUrl(parsed.data.destination_url); }
  catch { return errorResponse("Destination must be a resolvable public HTTPS URL.", 400); }
  let quote;
  try { quote = calculateHostedAdPrice(parsed.data.duration_days, parsed.data.categories.length); }
  catch { return errorResponse("Invalid package selection.", 400); }
  const screening = screenHostedAd({ title: parsed.data.title, description: parsed.data.description, destinationUrl: destination.href });
  if (screening.decision === "block") return errorResponse("This ad cannot be submitted because it appears to violate the advertising policy.", 422);
  const db = getWebhookDb();
  const [ad] = await db.insert(hostedAds).values({
    advertiserId: auth.user.id, title: parsed.data.title, description: parsed.data.description,
    destinationUrl: destination.href, creativeUrl: parsed.data.creative_url,
    categories: parsed.data.categories, durationDays: parsed.data.duration_days,
    priceCents: quote.totalPriceCents, currency: "USD", status: "pending_payment",
    moderationReason: screening.decision === "review" ? screening.reason : null,
  }).returning({ id: hostedAds.id, priceCents: hostedAds.priceCents, currency: hostedAds.currency, status: hostedAds.status });
  if (!ad) return errorResponse("Could not create hosted ad order.", 500);
  return jsonResponse({ ...ad, screening: screening.decision, review_required: screening.decision === "review" }, 201);
}
