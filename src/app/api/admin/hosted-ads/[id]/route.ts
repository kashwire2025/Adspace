import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { requireUserApi, requireRole } from "@/lib/auth/session";
import { getWebhookDb } from "@/lib/db/transaction-client";
import { auditLogs, hostedAds } from "@/lib/db/schema";
import { errorResponse, jsonResponse } from "@/lib/api/http";

export const runtime="nodejs";
const schema=z.object({action:z.enum(["approve","reject","suspend"]),reason:z.string().trim().max(500).optional()});
export async function PATCH(request:Request,context:{params:Promise<{id:string}>}):Promise<Response>{
  const auth=await requireUserApi(); if(auth.response)return auth.response;
  try{requireRole(auth.user,"admin");}catch{return errorResponse("Administrator access required.",403);}
  if(request.headers.get("origin")!==new URL(request.url).origin)return errorResponse("Invalid request origin",403);
  const {id}=await context.params; let body:unknown;
  try{body=await request.json();}catch{return errorResponse("Invalid JSON",400);}
  const parsed=schema.safeParse(body);if(!parsed.success)return errorResponse("Invalid moderation action",422);
  const db=getWebhookDb(); const [ad]=await db.select().from(hostedAds).where(eq(hostedAds.id,id)).limit(1);
  if(!ad)return errorResponse("Ad not found",404);
  const now=new Date();
  if(parsed.data.action==="approve"){
    if(!ad.paidAt || ad.status!=="pending_review")return errorResponse("Only paid ads awaiting review can be approved.",409);
    const expiresAt=new Date(now.getTime()+ad.durationDays*86400000);
    const changed = await db.update(hostedAds).set({status:"published",publishedAt:now,expiresAt,moderationReason:null,updatedAt:now}).where(and(eq(hostedAds.id,id),eq(hostedAds.status,"pending_review"))).returning({id:hostedAds.id});
    if (changed.length !== 1) return errorResponse("This ad was updated by another administrator. Refresh the queue and try again.",409);
  }else{
    await db.update(hostedAds).set({status:parsed.data.action==="reject"?"rejected":"suspended",moderationReason:parsed.data.reason??null,updatedAt:now}).where(eq(hostedAds.id,id));
  }
  await db.insert(auditLogs).values({actorId:auth.user.id,actorRoleSnapshot:auth.user.role,targetType:"hosted_ad",targetId:id,action:`hosted_ad_${({approve:"approved",reject:"rejected",suspend:"suspended"} as const)[parsed.data.action]}`,metadataJson:{reason:parsed.data.reason??null}});
  return jsonResponse({updated:true,action:parsed.data.action});
}
