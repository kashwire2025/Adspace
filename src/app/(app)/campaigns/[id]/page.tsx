import { notFound } from "next/navigation";

import { requireUser } from "@/lib/auth/session";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { orders, paymentAttempts, payments, platformConfigs } from "@/lib/db/schema";
import { getOrderAccess } from "@/lib/api/orders-access";
import { formatCents, formatDate, formatDateTime } from "@/lib/utils";
import { PRICING_RATES } from "@/lib/pricing";
import { StatusBadge } from "@/components/status-badge";
import { CampaignActions } from "./campaign-detail-actions";
import { PaymentCheckout } from "./payment-checkout";
import { CountrySetup } from "./country-setup";
import { CampaignAmountEditor } from "./amount-editor";
import { HideCampaignPaymentAttempt } from "./hide-payment-attempt";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export default async function CampaignDetailPage({ params }: RouteContext) {
  const user = await requireUser();
  const { id } = await params;
  const access = await getOrderAccess(user, id);
  if (access.status === "not_found") notFound();
  if (access.status === "forbidden") {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <h1 className="text-2xl font-semibold text-navy-950">Forbidden</h1>
        <p className="text-sm text-navy-700/70">
          You do not have access to this campaign.
        </p>
      </div>
    );
  }
  const order = access.order;
  const db = getDb();
  const [payment] = await db.select().from(payments)
    .where(eq(payments.orderId, order.id))
    .orderBy(desc(payments.createdAt))
    .limit(1);
  const [paymentAttempt] = await db.select().from(paymentAttempts)
    .where(and(eq(paymentAttempts.orderId, order.id), eq(paymentAttempts.hiddenFromAdvertiser, false)))
    .orderBy(desc(paymentAttempts.createdAt))
    .limit(1);
  const attemptRate = Number(paymentAttempt?.fxRate ?? "1");
  const actualFxFee = paymentAttempt?.currency === "NGN" ? Math.round(PRICING_RATES.fxFeeCents * attemptRate) : 0;
  const [platform] = await db
    .select({ displayName: platformConfigs.displayName })
    .from(platformConfigs)
    .where(eq(platformConfigs.platformKey, order.platformKey))
    .limit(1);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">
          Campaign details
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-navy-950 sm:text-3xl">
          {platform?.displayName ?? order.platformKey}
        </h1>
        <p className="mt-1 text-sm text-navy-700/70">
          Created {formatDate(order.createdAt)}.
        </p>
      </div>

      <div className="rounded-2xl border border-navy-100 bg-white p-5">
        <div className="flex items-center justify-between gap-3">
          <StatusBadge status={order.status} />
          <span className="text-xs text-navy-700/60">{order.id}</span>
        </div>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          <Row label="Destination" value={order.destinationUrl} />
          <Row label="Creative" value={order.creativeUrl ?? "—"} />
          <Row label="Currency" value={order.currency} />
          <Row label="Advertising budget (paid to ad platform)" value={formatCents(order.adSpendCents, "USD")} />
          <Row label="Adspace FX fee" value={paymentAttempt ? formatCents(actualFxFee, paymentAttempt.currency) : "US$1 only for NGN checkout"} />
          <Row label="Paystack fee" value={paymentAttempt ? formatCents(paymentAttempt.gatewayFeeMinor, paymentAttempt.currency) : "Calculated at checkout"} />
          <Row label="Platform service fee" value={formatCents(order.commissionCents, order.currency)} />
          <Row label={payment ? "Total paid to Adspace" : "Adspace service fee estimate"} value={formatCents(order.totalChargedCents, order.currency)} />
          <Row label="Final spent (external ad platform)" value={order.finalSpentCents != null ? formatCents(order.finalSpentCents, "USD") : "—"} />
          <Row label="Refunded" value={formatCents(order.refundedCents ?? 0, order.currency)} />
          <Row label="Terms accepted" value={formatDateTime(order.termsAcceptedAt)} />
          <Row label="Updated" value={formatDateTime(order.updatedAt)} />
        </dl>
      </div>

      {order.status === "pending_payment" ? (user.country ? <PaymentCheckout orderId={order.id} adSpendCents={order.adSpendCents} currency={user.country === "NG" ? "NGN" : "USD"} /> : <CountrySetup />) : null}
      {order.status === "pending_payment" && (!paymentAttempt || paymentAttempt.status === "failed") ? <CampaignAmountEditor orderId={order.id} initialSpendCents={order.adSpendCents} /> : null}
      {paymentAttempt?.status === "failed" ? <div className="rounded-xl border border-navy-100 bg-white p-4"><p className="text-sm font-semibold text-navy-950">Failed payment attempt</p><p className="mt-1 text-xs text-navy-700/70">{paymentAttempt.providerRef} · {formatCents(paymentAttempt.amountMinor, paymentAttempt.currency)}</p><HideCampaignPaymentAttempt id={paymentAttempt.id} /><p className="mt-2 text-xs text-navy-700/60">Hiding removes it from your view only. Chiptrakk retains the financial record for audit and reconciliation.</p></div> : null}
      <CampaignActions orderId={order.id} status={order.status} />
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-mist-50 px-3 py-2">
      <dt className="text-xs font-medium uppercase tracking-wide text-navy-700/60">
        {label}
      </dt>
      <dd className="mt-0.5 break-words text-sm text-navy-950">{value}</dd>
    </div>
  );
}