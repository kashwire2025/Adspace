import { and, desc, eq, gt } from "drizzle-orm";
import { z } from "zod";
import { requireUserApi } from "@/lib/auth/session";
import { getWebhookDb } from "@/lib/db/transaction-client";
import { hostedAds } from "@/lib/db/schema";
import { errorResponse, jsonResponse } from "@/lib/api/http";
import { HOSTED_AD_CATEGORIES, calculateHostedAdPrice } from "@/lib/hosted-ads/pricing";
import { screenHostedAd } from "@/lib/hosted-ads/screening";
import { deleteHostedAdImage, uploadHostedAdImage, validateHostedAdImage } from "@/lib/hosted-ads/imagekit";
import { assertResolvablePublicDestinationUrl } from "@/lib/security/destination";
import { verifyTurnstileToken } from "@/lib/security/turnstile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const categoryIds = HOSTED_AD_CATEGORIES.map((item) => item.id);
const schema = z.object({
  tier: z.enum(["standard", "premium"]),
  title: z.string().trim().min(5).max(90),
  description: z.string().trim().min(20).max(1200),
  destination_url: z.string().trim().min(8).max(2048),
  categories: z.array(z.enum(categoryIds as [string, ...string[]])).min(1).max(5).refine((items) => new Set(items).size === items.length),
  duration_days: z.number().int().min(1).max(365),
  public_contact_email: z.union([z.string().trim().email().max(254), z.literal("")]).optional(),
  show_public_contact_email: z.boolean().default(false),
  terms_accepted: z.literal("true"),
  turnstileToken: z.string().min(10).max(2048),
});

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const selected = url.searchParams.getAll("category");
  if (selected.some((id) => !categoryIds.includes(id as (typeof categoryIds)[number]))) return errorResponse("Invalid category filter", 400);
  const db = getWebhookDb();
  const rows = await db.select({
    id: hostedAds.id, title: hostedAds.title, description: hostedAds.description,
    destinationUrl: hostedAds.destinationUrl, creativeUrl: hostedAds.creativeUrl,
    categories: hostedAds.categories, publishedAt: hostedAds.publishedAt, expiresAt: hostedAds.expiresAt,
  }).from(hostedAds).where(and(eq(hostedAds.status, "published"), gt(hostedAds.expiresAt, new Date())))
    .orderBy(desc(hostedAds.publishedAt)).limit(100);
  const items = selected.length ? rows.filter((ad) => selected.some((id) => ad.categories.includes(id))) : rows;
  return jsonResponse({ items });
}

export async function POST(request: Request): Promise<Response> {
  const auth = await requireUserApi();
  if (auth.response) return auth.response;
  if (!auth.user) return errorResponse("Unauthorized", 401);
  if (request.headers.get("origin") !== new URL(request.url).origin) return errorResponse("Invalid request origin", 403);

  let form: FormData;
  try { form = await request.formData(); } catch { return errorResponse("Invalid form submission", 400); }
  const parsed = schema.safeParse({
    title: form.get("title"), description: form.get("description"),
    destination_url: form.get("destination_url"), categories: form.getAll("categories"), tier: form.get("tier"),
    duration_days: Number(form.get("duration_days")), terms_accepted: form.get("terms_accepted"),
    public_contact_email: String(form.get("public_contact_email") ?? "").trim(),
    show_public_contact_email: form.get("show_public_contact_email") === "on",
    turnstileToken: form.get("turnstileToken"),
  });
  if (!parsed.success) return errorResponse("Invalid hosted ad details", 422, parsed.error.issues);
  if (parsed.data.show_public_contact_email && !parsed.data.public_contact_email) return errorResponse("Enter a public contact email or turn off email display.", 422);

  const file = form.get("creative_file");
  if (!(file instanceof File)) return errorResponse("Choose an image for your ad.", 422);
  const fileError = await validateHostedAdImage(file);
  if (fileError) return errorResponse(fileError, 422);

  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  if (!(await verifyTurnstileToken(parsed.data.turnstileToken, "hosted_ad_publish", ip, new URL(request.url).hostname))) {
    return errorResponse("Security verification failed. Please try again.", 403);
  }

  let destination: URL;
  try { destination = await assertResolvablePublicDestinationUrl(parsed.data.destination_url); }
  catch { return errorResponse("Destination must be a resolvable public HTTPS URL.", 400); }

  let quote;
  try { quote = calculateHostedAdPrice(parsed.data.tier, parsed.data.duration_days, parsed.data.categories.length); }
  catch { return errorResponse("Invalid package selection.", 400); }

  let uploaded: { fileId: string; url: string };
  try { uploaded = await uploadHostedAdImage(file, auth.user.id); }
  catch (error) {
    console.error("Hosted ad image upload failed", error instanceof Error ? error.message : "unknown");
    return errorResponse("We could not upload your image. Please try again.", 502);
  }

  try {
    const screening = await screenHostedAd({
      title: parsed.data.title, description: parsed.data.description,
      destinationUrl: destination.href, creativeUrl: uploaded.url,
    });
    if (screening.decision === "block") {
      await deleteHostedAdImage(uploaded.fileId);
      return errorResponse("This ad cannot be submitted because it appears to violate the advertising policy.", 422);
    }

    const db = getWebhookDb();
    const [ad] = await db.insert(hostedAds).values({
      advertiserId: auth.user.id, title: parsed.data.title, description: parsed.data.description,
      destinationUrl: destination.href, creativeUrl: uploaded.url, creativeFileId: uploaded.fileId,
      categories: parsed.data.categories, packageTier: parsed.data.tier, durationDays: parsed.data.duration_days,
      publicContactEmail: parsed.data.public_contact_email || null, showPublicContactEmail: parsed.data.show_public_contact_email,
      priceCents: quote.totalPriceCents, currency: "USD", status: "pending_payment",
      moderationReason: screening.decision === "review" ? screening.reason : null,
    }).returning({ id: hostedAds.id, priceCents: hostedAds.priceCents, currency: hostedAds.currency, status: hostedAds.status });
    if (!ad) throw new Error("Hosted ad order was not created.");
    return jsonResponse({ ...ad, screening: screening.decision, review_required: screening.decision === "review" }, 201);
  } catch (error) {
    await deleteHostedAdImage(uploaded.fileId);
    console.error("Hosted ad submission failed", error instanceof Error ? error.message : "unknown");
    return errorResponse("We could not create your hosted ad. Please try again.", 500);
  }
}
