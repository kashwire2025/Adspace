import { z } from "zod";
import { getWebhookDb } from "@/lib/db/transaction-client";
import { hostedAds, hostedAdReports } from "@/lib/db/schema";
import { errorResponse, jsonResponse } from "@/lib/api/http";
import { eq } from "drizzle-orm";

export const runtime="nodejs";
export async function POST(request:Request):Promise<Response>{
  if(request.headers.get("origin")!==new URL(request.url).origin) return errorResponse("Invalid request origin",403);
  const type=request.headers.get("content-type")??"";
  let raw:Record<string,unknown>;
  try {
    if(type.includes("application/json")) raw=await request.json() as Record<string,unknown>;
    else {const form=await request.formData();raw=Object.fromEntries(form.entries());}
  } catch{return errorResponse("Invalid report",400);}
  const parsed=z.object({hosted_ad_id:z.string().uuid(),reason:z.enum(["prohibited_content","misleading","scam","broken_link","other"]).default("other"),details:z.string().max(1000).optional(),reporter_email:z.string().email().max(254).optional()}).safeParse(raw);
  if(!parsed.success)return errorResponse("Invalid report details",422);
  const db=getWebhookDb();
  const [ad]=await db.select({id:hostedAds.id}).from(hostedAds).where(eq(hostedAds.id,parsed.data.hosted_ad_id)).limit(1);
  if(!ad)return errorResponse("Ad not found",404);
  await db.insert(hostedAdReports).values({hostedAdId:ad.id,reason:parsed.data.reason,details:parsed.data.details??null,reporterEmail:parsed.data.reporter_email??null});
  if(type.includes("application/json"))return jsonResponse({received:true},201);
  return Response.redirect(new URL("/ads?reported=1",request.url),303);
}
