import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { hostedAds } from "@/lib/db/schema";
import { HostedAdCheckout } from "./hosted-ad-checkout";

export const dynamic = "force-dynamic";

export default async function HostedAdCheckoutPage({params}:{params:Promise<{id:string}>}) {
  const user=await requireUser(); const {id}=await params;
  const [ad]=await getDb().select().from(hostedAds).where(eq(hostedAds.id,id)).limit(1);
  if(!ad || ad.advertiserId!==user.id) notFound();
  if(ad.status!=="pending_payment") return <div className="mx-auto max-w-xl rounded-2xl border border-navy-100 bg-white p-6"><h1 className="text-xl font-semibold text-navy-950">Ad order status</h1><p className="mt-2 text-sm text-navy-700/70">Status: {ad.status.replaceAll("_"," ")}</p></div>;
  return <div className="mx-auto max-w-xl space-y-5"><div><p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">Checkout</p><h1 className="mt-1 text-2xl font-semibold text-navy-950">Complete your hosted ad payment</h1><p className="mt-2 text-sm text-navy-700/70">{ad.title}</p></div><HostedAdCheckout id={ad.id} priceCents={ad.priceCents} tier={ad.packageTier} durationDays={ad.durationDays}/></div>;
}
