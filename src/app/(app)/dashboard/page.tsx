import { and, desc, eq, sql } from "drizzle-orm";

import { requireUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { orders, platformConfigs, staffAssignments } from "@/lib/db/schema";
import { formatCents, formatDate } from "@/lib/utils";
import { StatusBadge } from "@/components/status-badge";
import Link from "next/link";

export const dynamic = "force-dynamic";

type SearchParams = { cursor?: string };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  const db = getDb();
  const { cursor } = await searchParams;

  const [stats] = await db
    .select({
      totalOrders: sql<number>`count(*)::int`,
      paidOrders: sql<number>`count(*) filter (where ${orders.status} in ('paid', 'in_review', 'live', 'paused_pending_settlement', 'partially_refunded', 'refunded', 'settled'))::int`,
    })
    .from(orders)
    .where(eq(orders.userId, user.id));

  const platforms = await db
    .select()
    .from(platformConfigs)
    .where(eq(platformConfigs.isActive, true));

  // Paginated list of the signed-in user's own orders.
  const limit = 10;
  const conditions = [eq(orders.userId, user.id)];
  if (cursor) {
    try {
      const decoded = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
      if (decoded?.createdAt && decoded?.id) {
        conditions.push(
          sql`(${orders.createdAt} < ${new Date(decoded.createdAt)} OR (${orders.createdAt} = ${new Date(decoded.createdAt)} AND ${orders.id} < ${decoded.id}))`,
        );
      }
    } catch {
      // ignore invalid cursor
    }
  }
  const filtered = await db
    .select()
    .from(orders)
    .where(conditions.length === 1 ? conditions[0] : and(...conditions))
    .orderBy(desc(orders.createdAt), desc(orders.id))
    .limit(limit + 1);

  const hasMore = filtered.length > limit;
  const items = hasMore ? filtered.slice(0, -1) : filtered;
  const last = items[items.length - 1];
  const nextCursor =
    hasMore && last
      ? Buffer.from(
          JSON.stringify({
            createdAt: new Date(last.createdAt).toISOString(),
            id: last.id,
          }),
        ).toString("base64url")
      : null;

  const assignment = user.role === "staff" ? await getStaffAssignment(user.id) : null;

  const totalOrders = stats?.totalOrders ?? 0;
  const paidOrders = stats?.paidOrders ?? 0;
  const firstName = user.name.split(" ")[0] || "there";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">
            Dashboard
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-navy-950 sm:text-3xl">
            {greeting}, {firstName}
          </h1>
          <p className="mt-1 text-sm text-navy-700/70">
            {user.email} · {user.role}
          </p>
        </div>
        <Link
          href="/campaigns/new"
          className="inline-flex items-center justify-center rounded-xl bg-navy-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-900"
        >
          New campaign
        </Link>
      </div>

      <section
        aria-label="Account summary"
        className="grid gap-4 sm:grid-cols-3"
      >
        <div className="rounded-2xl border border-navy-100 bg-white p-5">
          <p className="text-sm font-medium text-navy-700/70">Orders</p>
          <p className="mt-2 text-2xl font-semibold text-navy-950">
            {totalOrders}
          </p>
        </div>
        <div className="rounded-2xl border border-navy-100 bg-white p-5">
          <p className="text-sm font-medium text-navy-700/70">Paid campaigns</p>
          <p className="mt-2 text-2xl font-semibold text-navy-950">
            {paidOrders}
          </p>
        </div>
        <div className="rounded-2xl border border-navy-100 bg-white p-5">
          <p className="text-sm font-medium text-navy-700/70">Active platforms</p>
          <p className="mt-2 text-2xl font-semibold text-navy-950">
            {platforms?.length ?? 0}
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-navy-100 bg-white">
        <div className="flex items-center justify-between gap-4 border-b border-navy-100 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-navy-950">
              Your campaigns
            </h2>
            <p className="mt-1 text-sm text-navy-700/70">
              Paginated list of your orders. Click a row to view details.
            </p>
          </div>
        </div>
        {items.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-medium text-navy-950">No campaigns yet</p>
            <p className="mt-1 text-sm text-navy-700/70">
              Create your first campaign to get started.
            </p>
            <Link
              href="/campaigns/new"
              className="mt-4 inline-flex items-center justify-center rounded-xl bg-navy-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-900"
            >
              New campaign
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-mist-50 text-xs uppercase tracking-wide text-navy-700/60">
                <tr>
                  <th className="px-5 py-3 font-medium">Platform</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Amount due / paid</th>
                  <th className="px-5 py-3 font-medium">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-100/70">
                {items.map((order) => (
                  <tr key={order.id} className="hover:bg-mist-50/60">
                    <td className="px-5 py-3">
                      <Link
                        href={`/campaigns/${order.id}`}
                        className="font-medium text-navy-950 hover:underline"
                      >
                        {order.platformKey}
                      </Link>
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="px-5 py-3 text-navy-950">
                      {order.status === "pending_payment" ? formatCents(order.commissionCents, "USD") : formatCents(order.totalChargedCents, order.currency)}
                    </td>
                    <td className="px-5 py-3 text-navy-700/70">
                      {formatDate(order.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {hasMore && nextCursor ? (
          <div className="border-t border-navy-100 px-5 py-4">
            <Link
              href={`/dashboard?cursor=${encodeURIComponent(nextCursor)}`}
              className="text-sm font-semibold text-navy-700 underline-offset-4 hover:underline"
            >
              Load more
            </Link>
          </div>
        ) : null}
      </section>
    </div>
  );
}

async function getStaffAssignment(userId: string) {
  const [assignment] = await getDb()
    .select()
    .from(staffAssignments)
    .where(eq(staffAssignments.userId, userId))
    .limit(1);
  return assignment ?? null;
}