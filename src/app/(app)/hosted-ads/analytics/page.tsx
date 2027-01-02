import Link from "next/link";
import { and, count, desc, eq, gte, inArray, isNotNull } from "drizzle-orm";
import { requireUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { hostedAdAnalyticsEvents, hostedAds } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

export default async function HostedAdAnalyticsPage() {
  const user = await requireUser();
  const db = getDb();
  const ownAds = await db.select({ id: hostedAds.id, title: hostedAds.title, status: hostedAds.status })
    .from(hostedAds).where(eq(hostedAds.advertiserId, user.id));
  const ids = ownAds.map((ad) => ad.id);
  const [totals, countries, sources, daily, perAd] = ids.length ? await Promise.all([
    db.select({ eventType: hostedAdAnalyticsEvents.eventType, total: count() }).from(hostedAdAnalyticsEvents).where(inArray(hostedAdAnalyticsEvents.hostedAdId, ids)).groupBy(hostedAdAnalyticsEvents.eventType),
    db.select({ country: hostedAdAnalyticsEvents.countryCode, total: count() }).from(hostedAdAnalyticsEvents).where(and(inArray(hostedAdAnalyticsEvents.hostedAdId, ids), isNotNull(hostedAdAnalyticsEvents.countryCode))).groupBy(hostedAdAnalyticsEvents.countryCode).orderBy(desc(count())).limit(10),
    db.select({ host: hostedAdAnalyticsEvents.referrerHost, total: count() }).from(hostedAdAnalyticsEvents).where(and(inArray(hostedAdAnalyticsEvents.hostedAdId, ids), isNotNull(hostedAdAnalyticsEvents.referrerHost))).groupBy(hostedAdAnalyticsEvents.referrerHost).orderBy(desc(count())).limit(10),
    db.select({ date: hostedAdAnalyticsEvents.eventDate, eventType: hostedAdAnalyticsEvents.eventType, total: count() }).from(hostedAdAnalyticsEvents).where(and(inArray(hostedAdAnalyticsEvents.hostedAdId, ids), gte(hostedAdAnalyticsEvents.eventDate, new Date(Date.now() - 13 * 86400000).toISOString().slice(0, 10)))).groupBy(hostedAdAnalyticsEvents.eventDate, hostedAdAnalyticsEvents.eventType).orderBy(hostedAdAnalyticsEvents.eventDate),
    db.select({ adId: hostedAdAnalyticsEvents.hostedAdId, eventType: hostedAdAnalyticsEvents.eventType, total: count() }).from(hostedAdAnalyticsEvents).where(inArray(hostedAdAnalyticsEvents.hostedAdId, ids)).groupBy(hostedAdAnalyticsEvents.hostedAdId, hostedAdAnalyticsEvents.eventType),
  ]) : [[], [], [], [], []];
  const impressions = totals.find((row) => row.eventType === "impression")?.total ?? 0;
  const clicks = totals.find((row) => row.eventType === "click")?.total ?? 0;
  const ctr = impressions ? (clicks / impressions) * 100 : 0;
  const adStats = new Map<string, { impressions: number; clicks: number }>();
  for (const row of perAd) {
    const current = adStats.get(row.adId) ?? { impressions: 0, clicks: 0 };
    if (row.eventType === "impression") current.impressions = row.total;
    if (row.eventType === "click") current.clicks = row.total;
    adStats.set(row.adId, current);
  }
  const dailyMap = new Map<string, { impressions: number; clicks: number }>();
  for (const row of daily) {
    const current = dailyMap.get(row.date) ?? { impressions: 0, clicks: 0 };
    if (row.eventType === "impression") current.impressions = row.total;
    if (row.eventType === "click") current.clicks = row.total;
    dailyMap.set(row.date, current);
  }
  return <div className="mx-auto w-full max-w-6xl space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">Campaign reporting</p><h1 className="mt-1 text-2xl font-semibold text-navy-950 sm:text-3xl">Hosted ad analytics</h1><p className="mt-1 text-sm text-navy-700/70">Performance measured on the Chiptrakk hosted ads marketplace.</p></div><Link href="/hosted-ads" className="text-sm font-semibold underline">My hosted ads</Link></div>
    <section className="grid gap-3 sm:grid-cols-3">
      <Metric label="Impressions" value={impressions.toLocaleString()} />
      <Metric label="Outbound clicks" value={clicks.toLocaleString()} />
      <Metric label="Click-through rate" value={`${ctr.toFixed(2)}%`} />
    </section>
    <section className="rounded-2xl border border-navy-100 bg-white p-5"><h2 className="font-semibold text-navy-950">Audience countries</h2><p className="mt-1 text-xs text-navy-700/60">Based on Cloudflare visitor-country signals. VPNs and proxies may affect accuracy.</p>{countries.length ? <div className="mt-4 space-y-3">{countries.map((row) => <div key={row.country} className="flex items-center justify-between gap-3 text-sm"><span className="font-medium text-navy-800">{row.country}</span><span className="tabular-nums text-navy-700">{row.total.toLocaleString()} events</span></div>)}</div> : <p className="mt-4 text-sm text-navy-700/70">Country data will appear when visitor events are recorded.</p>}</section>
    <section className="rounded-2xl border border-navy-100 bg-white p-5"><h2 className="font-semibold text-navy-950">Traffic sources</h2>{sources.length ? <div className="mt-3 space-y-2">{sources.map((row) => <div key={row.host} className="flex items-center justify-between gap-3 text-sm"><span className="break-all text-navy-800">{row.host}</span><span className="tabular-nums text-navy-700">{row.total.toLocaleString()} events</span></div>)}</div> : <p className="mt-2 text-sm text-navy-700/70">Referral sources will appear when visitors arrive from other websites.</p>}</section>
    <section className="rounded-2xl border border-navy-100 bg-white p-5"><h2 className="font-semibold text-navy-950">Last 14 days</h2><div className="mt-3 space-y-2">{daily.length ? [...dailyMap.entries()].map(([date, value]) => <div key={date} className="grid grid-cols-[90px_1fr_1fr] gap-3 border-b border-navy-50 py-2 text-xs"><span className="text-navy-700/70">{date}</span><span>Impressions: <strong>{value.impressions}</strong></span><span>Clicks: <strong>{value.clicks}</strong></span></div>) : <p className="text-sm text-navy-700/70">No analytics recorded yet.</p>}</div></section>
    <section className="rounded-2xl border border-navy-100 bg-white p-5"><h2 className="font-semibold text-navy-950">Ad performance</h2><div className="mt-3 space-y-3">{ownAds.length ? ownAds.map((ad) => { const stats = adStats.get(ad.id) ?? { impressions: 0, clicks: 0 }; return <div key={ad.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-50 py-2"><div><Link href={`/hosted-ads/${ad.id}`} className="text-sm font-semibold text-navy-950 underline">{ad.title}</Link><p className="text-xs capitalize text-navy-700/60">{ad.status.replaceAll("_", " ")}</p></div><p className="text-xs tabular-nums text-navy-700">{stats.impressions.toLocaleString()} impressions · {stats.clicks.toLocaleString()} clicks</p></div>; }) : <p className="text-sm text-navy-700/70">You have not created any hosted ads yet.</p>}</div></section>
    <p className="text-xs text-navy-700/60">Unique visitors, age and gender are not shown because the current tracking does not collect reliable, consented demographic or identity data. These metrics count recorded marketplace events, not external ad-platform performance.</p>
  </div>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border border-navy-100 bg-white p-5"><p className="text-xs text-navy-700/60">{label}</p><p className="mt-1 text-2xl font-semibold tabular-nums text-navy-950">{value}</p></div>;
}
