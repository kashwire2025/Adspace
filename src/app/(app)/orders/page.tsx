import { desc, eq } from "drizzle-orm";

import { requireUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { orders, platformConfigs } from "@/lib/db/schema";
import { formatCents, formatDate } from "@/lib/utils";
import { StatusBadge } from "@/components/status-badge";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const user = await requireUser();
  const db = getDb();

  const platforms = await db
    .select({
      platformKey: platformConfigs.platformKey,
      displayName: platformConfigs.displayName,
    })
    .from(platformConfigs)
    .where(eq(platformConfigs.isActive, true));

  const platformNames = new Map(
    platforms.map((platform) => [platform.platformKey, platform.displayName]),
  );

  const rows = await db
    .select()
    .from(orders)
    .where(eq(orders.userId, user.id))
    .orderBy(desc(orders.createdAt));

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">
          Orders
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-navy-950 sm:text-3xl">
          My orders
        </h1>
        <p className="mt-1 text-sm text-navy-700/70">
          Every campaign order associated with your account.
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-navy-100 bg-white px-6 py-16 text-center">
          <h2 className="text-base font-semibold text-navy-950">
            No orders yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-navy-700/70">
            When an order is created and linked to your account, it will show
            here with its status, total charge, and timeline.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-navy-100 bg-white">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="bg-mist-50 text-xs uppercase tracking-wide text-navy-700/60">
              <tr>
                <th className="px-5 py-3 font-medium">Platform</th>
                <th className="px-5 py-3 font-medium">Destination</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Amount due / paid</th>
                <th className="px-5 py-3 font-medium">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-100/70">
              {rows.map((order) => (
                <tr key={order.id}>
                  <td className="px-5 py-3 font-medium text-navy-950">
                    {platformNames.get(order.platformKey) ?? order.platformKey}
                  </td>
                  <td className="max-w-[22rem] px-5 py-3 text-navy-700/70">
                    <span className="block truncate" title={order.destinationUrl}>
                      {order.destinationUrl}
                    </span>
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
    </div>
  );
}
