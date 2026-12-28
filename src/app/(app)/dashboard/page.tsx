import { desc, eq, sql } from "drizzle-orm";

import { requireUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import {
  orders,
  platformConfigs,
  staffAssignments,
} from "@/lib/db/schema";
import { formatCents, formatDate } from "@/lib/utils";
import { StatusBadge } from "@/components/status-badge";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireUser();
  const db = getDb();

  const [stats] = await db
    .select({
      totalOrders: sql<number>`count(*)::int`,
      totalChargedCents: sql<number>`coalesce(sum(${orders.totalChargedCents}), 0)::int`,
    })
    .from(orders)
    .where(eq(orders.userId, user.id));

  const platforms = await db
    .select()
    .from(platformConfigs)
    .where(eq(platformConfigs.isActive, true));

  const recentOrders = await db
    .select()
    .from(orders)
    .where(eq(orders.userId, user.id))
    .orderBy(desc(orders.createdAt))
    .limit(5);

  const assignment = user.role === "staff" ? await getStaffAssignment(user.id) : null;

  const totalOrders = stats?.totalOrders ?? 0;
  const totalChargedCents = stats?.totalChargedCents ?? 0;
  const firstName = user.name.split(" ")[0] || "there";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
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
          <p className="text-sm font-medium text-navy-700/70">Total charged</p>
          <p className="mt-2 text-2xl font-semibold text-navy-950">
            {formatCents(totalChargedCents)}
          </p>
        </div>
        <div className="rounded-2xl border border-navy-100 bg-white p-5">
          <p className="text-sm font-medium text-navy-700/70">Active platforms</p>
          <p className="mt-2 text-2xl font-semibold text-navy-950">
            {platforms?.length ?? 0}
          </p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-navy-100 bg-white lg:col-span-2">
          <div className="flex items-center justify-between gap-4 border-b border-navy-100 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-navy-950">
                Recent orders
              </h2>
              <p className="mt-1 text-sm text-navy-700/70">
                Your five most recent campaign orders.
              </p>
            </div>
            <a
              href="/orders"
              className="shrink-0 text-sm font-semibold text-navy-700 underline-offset-4 hover:underline"
            >
              View all
            </a>
          </div>

          {recentOrders.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-navy-950">
                No orders yet
              </p>
              <p className="mt-1 text-sm text-navy-700/70">
                Orders created under your account will appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-mist-50 text-xs uppercase tracking-wide text-navy-700/60">
                  <tr>
                    <th className="px-5 py-3 font-medium">Platform</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">Total</th>
                    <th className="px-5 py-3 font-medium">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-100/70">
                  {recentOrders.map((order) => (
                    <tr key={order.id}>
                      <td className="px-5 py-3 font-medium text-navy-950">
                        {order.platformKey}
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge status={order.status} />
                      </td>
                      <td className="px-5 py-3 text-navy-950">
                        {formatCents(order.totalChargedCents, order.currency)}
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
        </section>

        <aside className="space-y-6">
          <section className="rounded-2xl border border-navy-100 bg-white p-5">
            <h2 className="text-base font-semibold text-navy-950">
              Active platforms
            </h2>
            <ul className="mt-3 space-y-2">
              {platforms?.length ? (
                platforms.map((platform) => (
                  <li
                    key={platform.platformKey}
                    className="flex items-center justify-between gap-3 rounded-lg bg-mist-50 px-3 py-2"
                  >
                    <span className="text-sm font-medium text-navy-950">
                      {platform.displayName}
                    </span>
                    <span className="truncate font-mono text-xs text-navy-700/60">
                      {platform.platformKey}
                    </span>
                  </li>
                ))
              ) : (
                <li className="text-sm text-navy-700/70">
                  No active platforms configured.
                </li>
              )}
            </ul>
          </section>

          <section className="rounded-2xl border border-navy-100 bg-white p-5">
            <h2 className="text-base font-semibold text-navy-950">
              {user.role === "staff" ? "Staff assignment" : "Role access"}
            </h2>
            <div className="mt-3 text-sm text-navy-700/70">
              {user.role === "staff" && assignment ? (
                <>
                  <p>
                    Assignment:{" "}
                    <span className="font-medium text-navy-950">
                      {assignment.locked ? "locked" : "unlocked"}
                    </span>
                  </p>
                  <p className="mt-2">
                    Tasks:{" "}
                    <span className="font-medium text-navy-950">
                      {assignment.allowedTasks.join(", ") || "none"}
                    </span>
                  </p>
                </>
              ) : (
                <p>
                  Your role is{" "}
                  <span className="font-medium text-navy-950">{user.role}</span>.
                  An owner or admin can assign scoped staff access when needed.
                </p>
              )}
            </div>
          </section>
        </aside>
      </div>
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
