import { eq } from "drizzle-orm";

import { getDb } from "@/lib/db/client";
import { campaignMetricsDaily, orders } from "@/lib/db/schema";
import { formatCents, formatDate } from "@/lib/utils";
import { StatusBadge } from "@/components/status-badge";

type RouteContext = { params: Promise<{ slug: string }> };

export const dynamic = "force-dynamic";

export default async function PublicSharePage({ params }: RouteContext) {
  const { slug } = await params;
  const db = getDb();
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.publicSlug, slug))
    .limit(1);

  if (!order || !order.isPublicShareEnabled) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 py-12 text-center">
        <h1 className="text-2xl font-semibold text-navy-950">
          Campaign not available
        </h1>
        <p className="text-sm text-navy-700/70">
          This public share link is disabled or does not exist.
        </p>
      </div>
    );
  }

  const metrics = await db
    .select()
    .from(campaignMetricsDaily)
    .where(eq(campaignMetricsDaily.orderId, order.id))
    .orderBy(campaignMetricsDaily.metricDate);

  const totalReach = metrics.reduce((s, m) => s + m.reach, 0);
  const totalImpressions = metrics.reduce((s, m) => s + m.impressions, 0);
  const totalClicks = metrics.reduce((s, m) => s + m.clicksVisitors, 0);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 py-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">
          Public campaign
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-navy-950 sm:text-3xl">
          {order.platformKey}
        </h1>
        <p className="mt-1 text-sm text-navy-700/70">
          Started {formatDate(order.createdAt)} · Status{" "}
          <span className="font-medium">{order.status}</span>
        </p>
      </div>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-navy-100 bg-white p-5">
          <p className="text-sm font-medium text-navy-700/70">Reach</p>
          <p className="mt-2 text-2xl font-semibold text-navy-950">
            {totalReach.toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-navy-100 bg-white p-5">
          <p className="text-sm font-medium text-navy-700/70">Impressions</p>
          <p className="mt-2 text-2xl font-semibold text-navy-950">
            {totalImpressions.toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-navy-100 bg-white p-5">
          <p className="text-sm font-medium text-navy-700/70">Clicks / visitors</p>
          <p className="mt-2 text-2xl font-semibold text-navy-950">
            {totalClicks.toLocaleString()}
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-navy-100 bg-white p-5">
        <h2 className="text-base font-semibold text-navy-950">Daily metrics</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead className="bg-mist-50 text-xs uppercase tracking-wide text-navy-700/60">
              <tr>
                <th className="px-3 py-2 font-medium">Date</th>
                <th className="px-3 py-2 font-medium">Reach</th>
                <th className="px-3 py-2 font-medium">Impressions</th>
                <th className="px-3 py-2 font-medium">Clicks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-100/70">
              {metrics.map((m) => (
                <tr key={m.id}>
                  <td className="px-3 py-2 text-navy-700/70">
                    {formatDate(m.metricDate)}
                  </td>
                  <td className="px-3 py-2 text-navy-950">{m.reach}</td>
                  <td className="px-3 py-2 text-navy-950">{m.impressions}</td>
                  <td className="px-3 py-2 text-navy-950">{m.clicksVisitors}</td>
                </tr>
              ))}
              {metrics.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-4 text-center text-navy-700/60">
                    No metrics synced yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
