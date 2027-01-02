import Link from "next/link";
import { and, desc, eq, inArray } from "drizzle-orm";
import { requireUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { hostedAds, hostedAdPaymentAttempts } from "@/lib/db/schema";
import { HOSTED_AD_CATEGORIES } from "@/lib/hosted-ads/pricing";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

const statuses = ["all", "pending_payment", "payment_failed", "screening", "pending_review", "published", "rejected", "suspended", "expired"] as const;
type Filter = (typeof statuses)[number];

export default async function HostedAdsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const user = await requireUser();
  const params = await searchParams;
  const filter: Filter = statuses.includes(params.status as Filter) ? params.status as Filter : "all";
  const db = getDb();
  const ads = await db.select().from(hostedAds).where(eq(hostedAds.advertiserId, user.id)).orderBy(desc(hostedAds.createdAt));
  const attempts = ads.length ? await db.select().from(hostedAdPaymentAttempts).where(and(inArray(hostedAdPaymentAttempts.hostedAdId, ads.map((ad) => ad.id)), eq(hostedAdPaymentAttempts.hiddenFromAdvertiser, false))).orderBy(desc(hostedAdPaymentAttempts.createdAt)) : [];
  const latestAttemptByAd = new Map<string, (typeof attempts)[number]>();
  for (const attempt of attempts) if (!latestAttemptByAd.has(attempt.hostedAdId)) latestAttemptByAd.set(attempt.hostedAdId, attempt);
  const failedAdIds = new Set([...latestAttemptByAd.values()].filter((attempt) => attempt.status === "failed").map((attempt) => attempt.hostedAdId));
  const visible = filter === "all" ? ads : filter === "payment_failed" ? ads.filter((ad) => ad.status === "pending_payment" && failedAdIds.has(ad.id)) : ads.filter((ad) => ad.status === filter);
  const counts = Object.fromEntries(statuses.map((status) => [status, status === "all" ? ads.length : status === "payment_failed" ? ads.filter((ad) => ad.status === "pending_payment" && failedAdIds.has(ad.id)).length : ads.filter((ad) => ad.status === status).length]));

  return <div className="mx-auto w-full max-w-6xl space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">Campaign management</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-navy-950 sm:text-3xl">My hosted ads</h1><p className="mt-1 text-sm text-navy-700/70">Manage your published listings, payment-pending ads and campaign history.</p></div>
      <Link href="/ads/new" className="rounded-xl bg-navy-950 px-4 py-2.5 text-sm font-semibold text-white">Publish a hosted ad</Link>
    </div>
    <section aria-label="Hosted ad status filters" className="flex flex-wrap gap-2">
      {statuses.map((status) => <Link key={status} href={status === "all" ? "/hosted-ads" : `/hosted-ads?status=${status}`} aria-current={filter === status ? "page" : undefined} className={`rounded-full border px-3 py-1.5 text-xs font-medium ${filter === status ? "border-navy-950 bg-navy-950 text-white" : "border-navy-200 bg-white text-navy-700"}`}>{status.replaceAll("_", " ").replace(/^./, (s) => s.toUpperCase())} ({counts[status]})</Link>)}
    </section>
    {visible.length ? <div className="space-y-3">{visible.map((ad) => {
      const categories = ad.categories.map((id) => HOSTED_AD_CATEGORIES.find((c) => c.id === id)).filter(Boolean);
      const hasFailedPayment = ad.status === "pending_payment" && failedAdIds.has(ad.id);
      const badge = hasFailedPayment ? "bg-red-50 text-red-800" : ad.status === "published" ? "bg-emerald-50 text-emerald-800" : ad.status === "pending_payment" ? "bg-amber-50 text-amber-800" : ad.status === "rejected" ? "bg-red-50 text-red-800" : ad.status === "suspended" ? "bg-rose-50 text-rose-800" : "bg-slate-100 text-slate-700";
      return <article key={ad.id} className="rounded-2xl border border-navy-100 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h2 className="font-semibold text-navy-950"><Link href={`/hosted-ads/${ad.id}`} className="hover:underline">{ad.title}</Link></h2><p className="mt-1 text-xs text-navy-700/60">Created {formatDate(ad.createdAt)} · {ad.packageTier ?? "Hosted ad"} · {ad.durationDays} days</p></div><span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${badge}`}>{hasFailedPayment ? "Payment failed" : ad.status.replaceAll("_", " ")}</span></div>
        <div className="mt-3 flex flex-wrap gap-1.5">{categories.map((c) => c ? <span key={c.id} className={`rounded-full border px-2 py-1 text-[11px] ${c.color}`}>{c.label}</span> : null)}</div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-navy-700/75">{new Intl.NumberFormat("en-US", { style: "currency", currency: ad.currency }).format(ad.priceCents / 100)}{ad.expiresAt ? ` · Expires ${formatDate(ad.expiresAt)}` : ""}</p><div className="flex flex-wrap gap-2"><Link href={`/hosted-ads/${ad.id}`} className="rounded-lg border border-navy-200 px-3 py-2 text-xs font-semibold text-navy-800">View details</Link>{ad.status === "pending_payment" ? <Link href={`/ads/${ad.id}/checkout`} className="rounded-lg bg-navy-950 px-3 py-2 text-xs font-semibold text-white">Continue to checkout</Link> : null}{ad.status === "published" ? <Link href="/ads" className="rounded-lg border border-navy-200 px-3 py-2 text-xs font-semibold text-navy-800">View marketplace</Link> : null}</div></div>
      </article>;
    })}</div> : <div className="rounded-2xl border border-navy-100 bg-white p-10 text-center"><h2 className="font-semibold text-navy-950">No hosted ads in this view</h2><p className="mt-1 text-sm text-navy-700/70">Choose another status or publish your first hosted ad.</p></div>}
  </div>;
}
