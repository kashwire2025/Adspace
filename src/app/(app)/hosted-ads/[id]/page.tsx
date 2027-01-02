import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { auditLogs, hostedAdPaymentAttempts, hostedAds } from "@/lib/db/schema";
import { HOSTED_AD_CATEGORIES } from "@/lib/hosted-ads/pricing";
import { formatCents, formatDateTime } from "@/lib/utils";
import { HostedAdAmountEditor } from "./amount-editor";
import { HidePaymentAttempt } from "./hide-payment-attempt";

export const dynamic = "force-dynamic";

export default async function HostedAdDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const db = getDb();
  const [ad] = await db.select().from(hostedAds).where(and(eq(hostedAds.id, id), eq(hostedAds.advertiserId, user.id))).limit(1);
  if (!ad) notFound();

  const [attempts, events] = await Promise.all([
    db.select().from(hostedAdPaymentAttempts).where(and(eq(hostedAdPaymentAttempts.hostedAdId, id), eq(hostedAdPaymentAttempts.hiddenFromAdvertiser, false))).orderBy(desc(hostedAdPaymentAttempts.createdAt)),
    db.select().from(auditLogs).where(and(eq(auditLogs.targetType, "hosted_ad"), eq(auditLogs.targetId, id))).orderBy(desc(auditLogs.createdAt)),
  ]);

  const timeline = [
    { at: ad.createdAt, title: "Ad submitted", detail: "Your hosted ad was created." },
    ...(attempts.flatMap((attempt) => [
      { at: attempt.createdAt, title: "Payment attempt started", detail: `${attempt.providerRef} · ${formatCents(attempt.amountMinor, attempt.currency)} total, including ${formatCents(attempt.gatewayFeeMinor, attempt.currency)} gateway fee` },
      ...(attempt.updatedAt.getTime() > attempt.createdAt.getTime() ? [{ at: attempt.updatedAt, title: `Payment ${attempt.status.replaceAll("_", " ")}`, detail: `Latest recorded status for reference ${attempt.providerRef}.` }] : []),
    ])),
    ...(ad.paidAt ? [{ at: ad.paidAt, title: "Payment confirmed", detail: "Payment was verified for this hosted ad." }] : []),
    ...(ad.publishedAt ? [{ at: ad.publishedAt, title: "Ad published", detail: "Your hosted ad became visible in the marketplace." }] : []),
    ...events.map((event) => ({ at: event.createdAt, title: event.action.replaceAll("_", " "), detail: typeof event.metadataJson === "object" && event.metadataJson && "reason" in event.metadataJson ? String(event.metadataJson.reason ?? "Administrative update") : "Administrative update" })),
    ...(ad.expiresAt ? [{ at: ad.expiresAt, title: "Scheduled expiry", detail: "The end of the paid campaign period." }] : []),
  ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  const categories = ad.categories.map((id) => HOSTED_AD_CATEGORIES.find((category) => category.id === id)).filter(Boolean);
  return <div className="mx-auto w-full max-w-4xl space-y-6">
    <Link href="/hosted-ads" className="text-sm font-semibold text-navy-700 underline">← Back to My hosted ads</Link>
    <section className="rounded-2xl border border-navy-100 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">Hosted ad details</p><h1 className="mt-1 text-2xl font-semibold text-navy-950">{ad.title}</h1></div>
        <span className="rounded-full bg-mist-50 px-3 py-1 text-xs font-semibold capitalize text-navy-800">{ad.status.replaceAll("_", " ")}</span>
      </div>
      <p className="mt-3 whitespace-pre-wrap text-sm text-navy-700/80">{ad.description}</p>
      <div className="mt-4 flex flex-wrap gap-1.5">{categories.map((category) => category ? <span key={category.id} className={`rounded-full border px-2.5 py-1 text-xs ${category.color}`}>{category.label}</span> : null)}</div>
      <dl className="mt-5 grid gap-4 border-t border-navy-100 pt-4 sm:grid-cols-2">
        <div><dt className="text-xs text-navy-700/60">Package</dt><dd className="mt-1 text-sm font-semibold capitalize text-navy-950">{ad.packageTier ?? "Hosted ad"} · {ad.durationDays} days</dd></div>
        <div><dt className="text-xs text-navy-700/60">Campaign price (before gateway fee)</dt><dd className="mt-1 text-sm font-semibold text-navy-950">{formatCents(ad.priceCents, ad.currency)}</dd></div>
        <div><dt className="text-xs text-navy-700/60">Created</dt><dd className="mt-1 text-sm text-navy-950">{formatDateTime(ad.createdAt)}</dd></div>
        <div><dt className="text-xs text-navy-700/60">Expiry</dt><dd className="mt-1 text-sm text-navy-950">{ad.expiresAt ? formatDateTime(ad.expiresAt) : "Not scheduled yet"}</dd></div>
        <div className="sm:col-span-2"><dt className="text-xs text-navy-700/60">Audience targeting</dt><dd className="mt-1 text-sm text-navy-950">{ad.targetCountries.includes("*") ? "Worldwide" : ad.targetCountries.join(", ")}</dd></div>
      </dl>
      {ad.status === "pending_payment" ? <Link href={`/ads/${ad.id}/checkout`} className="mt-5 inline-flex rounded-xl bg-navy-950 px-4 py-2.5 text-sm font-semibold text-white">Continue to checkout</Link> : null}
      {ad.moderationReason ? <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Moderation note: {ad.moderationReason}</p> : null}
      {ad.status === "pending_payment" ? <HostedAdAmountEditor id={ad.id} tier={ad.packageTier} initialDuration={ad.durationDays} initialCategories={ad.categories} /> : null}
    </section>
    <section className="rounded-2xl border border-navy-100 bg-white p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-navy-950">Campaign timeline</h2>
      <p className="mt-1 text-sm text-navy-700/65">Submission, payment and moderation events recorded for this ad.</p>
      {timeline.length ? <ol className="mt-5 space-y-4 border-l border-navy-200 pl-4">{timeline.map((event, index) => <li key={`${event.title}-${index}`} className="relative"><span className="absolute -left-[1.32rem] top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-navy-700 ring-1 ring-navy-200" /><p className="text-sm font-semibold capitalize text-navy-950">{event.title}</p><p className="mt-0.5 text-xs text-navy-700/60">{formatDateTime(event.at)}</p><p className="mt-1 break-words text-sm text-navy-700/75">{event.detail}</p></li>)}</ol> : <p className="mt-4 text-sm text-navy-700/70">No timeline events have been recorded yet.</p>}
    </section>
    {attempts.some((attempt) => attempt.status === "failed") ? <section className="rounded-2xl border border-navy-100 bg-white p-5"><h2 className="font-semibold text-navy-950">Failed payment attempts</h2><div className="mt-3 space-y-3">{attempts.filter((attempt) => attempt.status === "failed").map((attempt) => <div key={attempt.id} className="border-b border-navy-50 pb-3"><p className="text-sm text-navy-800">{attempt.providerRef} · {formatCents(attempt.amountMinor, attempt.currency)}</p><HidePaymentAttempt id={attempt.id} /></div>)}</div><p className="mt-2 text-xs text-navy-700/60">Hiding removes the failed attempt from your view only. Chiptrakk retains the payment record for audit and reconciliation.</p></section> : null}
  </div>;
}
