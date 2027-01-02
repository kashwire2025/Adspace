import Link from "next/link";
import { headers } from "next/headers";
import type { Metadata } from "next";
import { and, desc, eq, gt } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { hostedAds } from "@/lib/db/schema";
import { HOSTED_AD_CATEGORIES } from "@/lib/hosted-ads/pricing";
import { HostedAdTrackedLink } from "@/components/hosted-ad-tracked-link";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Browse Hosted Ads and Sponsored Listings",
  description: "Discover sponsored products and services published by advertisers on Chiptrakk. Browse hosted advertisements by category.",
  alternates: { canonical: "/ads" },
  openGraph: { title: "Browse Hosted Ads and Sponsored Listings", description: "Discover sponsored products and services published by advertisers on Chiptrakk. Browse hosted advertisements by category.", url: "/ads", type: "website" },
};

export default async function HostedAdsMarketplace({ searchParams }: { searchParams: Promise<{ category?: string | string[] }> }) {
  const params = await searchParams;
  const selected = (Array.isArray(params.category) ? params.category : params.category ? [params.category] : []).filter((id) => HOSTED_AD_CATEGORIES.some((c) => c.id === id));
  const db = getDb();
  const requestHeaders = await headers();
  const visitorCountry = (requestHeaders.get("cf-ipcountry") ?? "").toUpperCase();
  const rows = await db.select().from(hostedAds).where(and(eq(hostedAds.status, "published"), gt(hostedAds.expiresAt, new Date()))).orderBy(desc(hostedAds.publishedAt)).limit(100);
  const countryVisible = rows.filter((ad) => ad.targetCountries.includes("*") || (visitorCountry && visitorCountry !== "XX" && ad.targetCountries.includes(visitorCountry)));
  const ads = selected.length ? countryVisible.filter((ad) => selected.some((id) => ad.categories.includes(id))) : countryVisible;
  return <main className="mx-auto min-h-[65vh] max-w-6xl space-y-7 px-4 py-10 sm:px-6">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">Chiptrakk Ads</p><h1 className="mt-1 text-3xl font-semibold tracking-tight text-navy-950">Discover advertised products and services</h1><p className="mt-2 text-sm text-navy-700/70">Browse sponsored listings published directly by advertisers.</p></div><Link href="/ads/new" className="rounded-xl bg-navy-950 px-4 py-3 text-sm font-semibold text-white">Advertise on Chiptrakk Ads</Link></div>
    <section id="categories" className="scroll-mt-24"><h2 className="text-sm font-semibold text-navy-950">Browse categories</h2><p className="mt-1 text-xs text-navy-700/65">Choose one or more categories to filter sponsored listings.</p><form className="mt-2 flex flex-wrap gap-2">{HOSTED_AD_CATEGORIES.map((c) => <label key={c.id} className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors ${c.color}`}><input type="checkbox" name="category" value={c.id} defaultChecked={selected.includes(c.id)} />{c.label}</label>)}<button className="rounded-full bg-navy-950 px-3 py-1.5 text-xs font-semibold text-white">Apply filters</button><Link href="/ads" className="rounded-full px-3 py-1.5 text-xs underline">Clear</Link></form></section>
    {ads.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{ads.map((ad) => <article key={ad.id} className="overflow-hidden rounded-2xl border border-navy-100 bg-white"><HostedAdTrackedLink adId={ad.id} href={ad.destinationUrl}><img src={ad.creativeUrl} alt="" className="aspect-[16/9] w-full object-cover" loading="lazy" /></HostedAdTrackedLink><div className="space-y-3 p-4"><p className="text-[10px] font-semibold uppercase tracking-wider text-navy-700/60">Sponsored</p><h2 className="text-lg font-semibold text-navy-950">{ad.title}</h2><p className="line-clamp-3 text-sm text-navy-700/80">{ad.description}</p><div className="flex flex-wrap gap-1">{ad.categories.map((id) => { const category = HOSTED_AD_CATEGORIES.find((c) => c.id===id); return <span key={id} className={`rounded-full border px-2 py-1 text-[11px] font-medium ${category?.color ?? "border-slate-200 bg-slate-50 text-slate-700"}`}>{category?.label ?? id}</span>; })}</div><HostedAdTrackedLink adId={ad.id} href={ad.destinationUrl} trackImpression={false} className="inline-flex text-sm font-semibold text-navy-950 underline">Visit advertiser</HostedAdTrackedLink>{ad.showPublicContactEmail && ad.publicContactEmail ? <a href={`mailto:${ad.publicContactEmail}`} className="block text-sm font-medium text-navy-800 underline">{ad.publicContactEmail}</a> : null}<form action="/api/hosted-ads/report" method="post"><input type="hidden" name="hosted_ad_id" value={ad.id}/><input type="hidden" name="reason" value="other"/><button className="ml-4 text-xs text-navy-700/60 underline">Report ad</button></form></div></article>)}</div> : <div className="rounded-2xl border border-navy-100 bg-white p-10 text-center"><h2 className="font-semibold text-navy-950">No ads found</h2><p className="mt-1 text-sm text-navy-700/70">Try another category or check back later.</p></div>}
  </main>;
}
