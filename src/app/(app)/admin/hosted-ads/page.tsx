import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { hostedAds, hostedAdReports } from "@/lib/db/schema";
import { HOSTED_AD_CATEGORIES } from "@/lib/hosted-ads/pricing";
import { redirect } from "next/navigation";
import { HostedAdModeration } from "./moderation";

export const dynamic="force-dynamic";
export default async function HostedAdsAdminPage(){
  const user=await requireUser();if(user.role!=="owner"&&user.role!=="admin")redirect("/dashboard");
  const db=getDb();
  const reports=await db.select({report:hostedAdReports,ad:hostedAds}).from(hostedAdReports).innerJoin(hostedAds,eq(hostedAdReports.hostedAdId,hostedAds.id)).where(eq(hostedAdReports.status,"open")).orderBy(desc(hostedAdReports.createdAt)).limit(100);
  const items=await db.select().from(hostedAds).where(eq(hostedAds.status,"pending_review")).orderBy(desc(hostedAds.createdAt)).limit(100);
  return <div className="mx-auto max-w-6xl space-y-5"><div><p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">Administration</p><h1 className="mt-1 text-2xl font-semibold text-navy-950">Hosted ad moderation</h1><p className="mt-1 text-sm text-navy-700/70">Review paid listings held by automated screening.</p></div><section className="space-y-3"><h2 className="text-lg font-semibold text-navy-950">Paid ads awaiting review</h2>{items.length?items.map(ad=><article key={ad.id} className="space-y-3 rounded-2xl border border-navy-100 bg-white p-5"><div><h2 className="font-semibold text-navy-950">{ad.title}</h2><p className="mt-1 text-sm text-navy-700/80">{ad.description}</p><div className="mt-2 flex flex-wrap gap-1.5">{ad.categories.map((id) => { const category = HOSTED_AD_CATEGORIES.find((item) => item.id === id); return <span key={id} className={`rounded-full border px-2 py-1 text-[11px] ${category?.color ?? "border-slate-200 bg-slate-50 text-slate-700"}`}>{category?.label ?? id}</span>; })}</div><p className="mt-2 text-xs text-amber-800">{ad.moderationReason}</p><p className="mt-1 text-xs text-navy-700/65">Targeting: {ad.targetCountries.includes("*") ? "Worldwide" : ad.targetCountries.join(", ")}</p><a className="text-sm underline" href={ad.destinationUrl} target="_blank" rel="noopener noreferrer">Open destination</a></div><HostedAdModeration id={ad.id}/></article>):<p className="rounded-2xl border border-navy-100 bg-white p-8 text-sm text-navy-700/70">No ads are awaiting review.</p>}</section><section className="space-y-3"><h2 className="text-lg font-semibold text-navy-950">Visitor reports</h2>{reports.length?reports.map(({report,ad})=><article key={report.id} className="space-y-2 rounded-2xl border border-navy-100 bg-white p-4"><p className="text-sm font-semibold text-navy-950">{ad.title}</p><p className="text-sm text-navy-700">Reason: {report.reason.replaceAll("_"," ")}</p>{report.details&&<p className="text-sm text-navy-700/70">{report.details}</p>}<HostedAdModeration id={ad.id}/></article>):<p className="rounded-2xl border border-navy-100 bg-white p-6 text-sm text-navy-700/70">No open visitor reports.</p>}</section></div>;
}
