import { and, eq, gt } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { hostedAds, hostedAdAnalyticsEvents } from "@/lib/db/schema";
import { errorResponse, jsonResponse } from "@/lib/api/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({ event: z.enum(["impression", "click"]) });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  if (request.headers.get("origin") !== new URL(request.url).origin) return errorResponse("Invalid request origin", 403);
  let raw: unknown;
  try { raw = await request.json(); } catch { return errorResponse("Invalid event", 400); }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return errorResponse("Invalid event type", 422);
  const agent = (request.headers.get("user-agent") ?? "").toLowerCase();
  if (!agent || /bot|crawler|spider|headless|preview|facebookexternalhit|whatsapp/i.test(agent)) return jsonResponse({ recorded: false, reason: "automated_traffic" });
  const { id } = await context.params;
  const now = new Date();
  const db = getDb();
  const [ad] = await db.select({ id: hostedAds.id, targetCountries: hostedAds.targetCountries }).from(hostedAds).where(and(
    eq(hostedAds.id, id), eq(hostedAds.status, "published"), gt(hostedAds.expiresAt, now),
  )).limit(1);
  if (!ad) return errorResponse("Ad is not currently available", 404);
  const country = (request.headers.get("cf-ipcountry") ?? "").toUpperCase();
  const countryCode = /^[A-Z]{2}$/.test(country) && country !== "XX" ? country : null;\n  if (!ad.targetCountries.includes("*") && (!countryCode || !ad.targetCountries.includes(countryCode))) return errorResponse("Ad is not targeted to this location", 404);
  let referrerHost: string | null = null;
  try {
    const referrer = request.headers.get("referer");
    if (referrer) referrerHost = new URL(referrer).hostname.slice(0, 255);
  } catch { referrerHost = null; }
  await db.insert(hostedAdAnalyticsEvents).values({
    hostedAdId: id,
    eventType: parsed.data.event,
    countryCode,
    referrerHost,
    eventDate: now.toISOString().slice(0, 10),
  });
  return jsonResponse({ recorded: true }, 201);
}
