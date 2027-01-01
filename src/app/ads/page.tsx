import Link from "next/link";
import type { Metadata } from "next";
import { and, desc, eq, gt } from "drizzle-orm";
import { getWebhookDb } from "@/lib/db/transaction-client";
import { hostedAds } from "@/lib/db/schema";
import { HOSTED_AD_CATEGORIES } from "@/lib/hosted-ads/pricing";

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
  const db = getWebhookDb();
  const rows = await db.select().from(hostedAds).where(and(eq(hostedAds.status, "published"), gt(hostedAds.expiresAt, new Date()))).orderBy(desc(hostedAds.publishedAt)).limit(100);
  const ads = selected.length ? rows.filter((ad) => selected.some((id) => ad.categories.includes(id))) : rows;
  return <main className="mx-auto min-h-[65vh] max-w-6xl space-y-7 px-4 py-10 sm:px-6">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">Chiptrakk Ads</p><h1 className="mt-1 text-3xl font-semibold tracking-tight text-navy-950">Discover advertised products and services</h1><p className="mt-2 text-sm text-navy-700/70">Browse sponsored listings published directly by advertisers.</p></div><Link href="/ads/new" className="rounded-xl bg-navy-950 px-4 py-3 text-sm font-semibold text-white">Advertise on Chiptrakk Ads</Link></div>
    <section id="categories" className="scroll-mt-24"><h2 className="text-sm font-semibold text-navy-950">Browse categories</h2><p className="mt-1 text-xs text-navy-700/65">Choose one or more categories to filter sponsored listings.</p><form className="mt-2 flex flex-wrap gap-2">{HOSTED_AD_CATEGORIES.map((c) => <label key={c.id} className="rounded-full border border-navy-200 px-3 py-1.5 text-xs text-navy-800"><input type="checkbox" name="category" value={c.id} defaultChecked={selected.includes(c.id)} className="mr-1.5" />{c.label}</label>)}<button className="rounded-full bg-navy-950 px-3 py-1.5 text-xs font-semibold text-white">Apply filters</button><Link href="/ads" className="rounded-full px-3 py-1.5 text-xs underline">Clear</Link></form></section>
    {ads.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{ads.map((ad) => <article key={ad.id} className="overflow-hidden rounded-2xl border border-navy-100 bg-white"><a href={ad.destinationUrl} target="_blank" rel="noopener noreferrer sponsored"><img src={ad.creativeUrl} alt="" className="aspect-[16/9] w-full object-cover" loading="lazy" /></a><div className="space-y-3 p-4"><p className="text-[10px] font-semibold uppercase tracking-wider text-navy-700/60">Sponsored</p><h2 className="text-lg font-semibold text-navy-950">{ad.title}</h2><p className="line-clamp-3 text-sm text-navy-700/80">{ad.description}</p><div className="flex flex-wrap gap-1">{ad.categories.map((id) => <span key={id} className="rounded-full bg-mist-50 px-2 py-1 text-[11px] text-navy-700">{HOSTED_AD_CATEGORIES.find((c) => c.id===id)?.label ?? id}</span>)}</div><a href={ad.destinationUrl} target="_blank" rel="noopener noreferrer sponsored" className="inline-flex text-sm font-semibold text-navy-950 underline">Visit advertiser</a>{ad.showPublicContactEmail && ad.publicContactEmail ? <a href={`mailto:${"${ad.publicContactEmail}"}`} className="block text-sm font-medium text-navy-800 underline">Contact advertiser by email</a> : null}<form action="/api/hosted-ads/report" method="post"><input type="hidden" name="hosted_ad_id" value={ad.id}/><input type="hidden" name="reason" value="other"/><button className="ml-4 text-xs text-navy-700/60 underline">Report ad</button></form></div></article>)}</div> : <div className="rounded-2xl border border-navy-100 bg-white p-10 text-center"><h2 className="font-semibold text-navy-950">No ads found</h2><p className="mt-1 text-sm text-navy-700/70">Try another category or check back later.</p></div>}
  </main>;
}
