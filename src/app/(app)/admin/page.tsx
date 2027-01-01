import { count, desc, eq, inArray, sql } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";

import { requireUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { orders, platformConfigs, staffAssignments, users } from "@/lib/db/schema";
import { AdminTabs } from "./admin-tabs";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await requireUser();
  if (user.role !== "owner") redirect("/dashboard");

  const db = getDb();
  const [platforms, allStaff, assignments, recentOrders, orderStats, activeTeam, activePlatforms] =
    await Promise.all([
      db.select().from(platformConfigs).orderBy(platformConfigs.platformKey),
      db
        .select({
          id: users.id,
          email: users.email,
          name: users.name,
          role: users.role,
          status: users.status,
          createdAt: users.createdAt,
        })
        .from(users)
        .where(inArray(users.role, ["admin", "staff"]))
        .orderBy(desc(users.createdAt)),
      db.select().from(staffAssignments),
      db.select().from(orders).orderBy(desc(orders.createdAt), desc(orders.id)).limit(50),
      db.select({
        total: count(),
        awaitingPayment: sql<number>`count(*) filter (where ${orders.status} = 'pending_payment')::int`,
        paidOrInProgress: sql<number>`count(*) filter (where ${orders.status} in ('paid', 'in_review', 'live', 'paused_pending_settlement', 'partially_refunded', 'refunded', 'settled'))::int`,
      }).from(orders),
      db.select({ total: count() }).from(users)
        .where(sql`${users.role} in ('admin', 'staff') and ${users.status} = 'active' and ${users.deletedAt} is null`),
      db.select({ total: count() }).from(platformConfigs).where(eq(platformConfigs.isActive, true)),
    ]);

  const assignmentMap = new Map(assignments.map((a) => [a.userId, a]));
  const staffWithTasks = allStaff
    .filter((member) => member.status !== "deleted")
    .map((member) => ({
      ...member,
      allowedTasks: (assignmentMap.get(member.id)?.allowedTasks as string[] | undefined) ?? [],
      locked: assignmentMap.get(member.id)?.locked ?? false,
    }));
  const stats = orderStats[0];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">
            Administration
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-navy-950 sm:text-3xl">
            Super Admin control centre
          </h1>
          <p className="mt-1 text-sm text-navy-700/70">
            Monitor orders, manage platforms and team access.
          </p>
        </div>
        <Link href="/admin/audit" className="text-sm font-semibold text-navy-700 underline-offset-4 hover:underline">
          View audit log
        </Link>
      </div>

      <section aria-label="Business overview" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-navy-100 bg-white p-5">
          <p className="text-sm font-medium text-navy-700/70">Total orders</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-navy-950">{stats?.total ?? 0}</p>
          <p className="mt-1 text-xs text-navy-700/60">{stats?.paidOrInProgress ?? 0} paid or in progress</p>
        </div>
        <div className="rounded-2xl border border-navy-100 bg-white p-5">
          <p className="text-sm font-medium text-navy-700/70">Awaiting payment</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-navy-950">{stats?.awaitingPayment ?? 0}</p>
          <p className="mt-1 text-xs text-navy-700/60">Orders pending payment</p>
        </div>
        <div className="rounded-2xl border border-navy-100 bg-white p-5">
          <p className="text-sm font-medium text-navy-700/70">Active team</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-navy-950">{activeTeam[0]?.total ?? 0}</p>
          <p className="mt-1 text-xs text-navy-700/60">Administrators and staff</p>
        </div>
        <div className="rounded-2xl border border-navy-100 bg-white p-5">
          <p className="text-sm font-medium text-navy-700/70">Available platforms</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-navy-950">{activePlatforms[0]?.total ?? 0}</p>
          <p className="mt-1 text-xs text-navy-700/60">Enabled for campaign intake</p>
        </div>
      </section>

      <section aria-label="Owner tools" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Link href="/admin/customers" className="rounded-2xl border border-navy-100 bg-white p-4 transition hover:border-navy-300 hover:bg-mist-50">
          <p className="text-sm font-semibold text-navy-950">Customer accounts</p>
          <p className="mt-1 text-xs text-navy-700/70">Search customers and manage account access.</p>
        </Link>
        <Link href="/admin/orders" className="rounded-2xl border border-navy-100 bg-white p-4 transition hover:border-navy-300 hover:bg-mist-50">
          <p className="text-sm font-semibold text-navy-950">Orders & settlements</p>
          <p className="mt-1 text-xs text-navy-700/70">Review campaign orders and settlement status.</p>
        </Link>
        <Link href="/admin/hosted-ads" className="rounded-2xl border border-navy-100 bg-white p-4 transition hover:border-navy-300 hover:bg-mist-50">
          <p className="text-sm font-semibold text-navy-950">Hosted ad moderation</p>
          <p className="mt-1 text-xs text-navy-700/70">Review held ads and visitor reports.</p>
        </Link>
        <Link href="/admin/audit" className="rounded-2xl border border-navy-100 bg-white p-4 transition hover:border-navy-300 hover:bg-mist-50">
          <p className="text-sm font-semibold text-navy-950">Security & audit</p>
          <p className="mt-1 text-xs text-navy-700/70">Inspect privileged account and platform activity.</p>
        </Link>
      </section>

      <AdminTabs
        platforms={platforms}
        staff={staffWithTasks}
        orders={recentOrders}
      />
    </div>
  );
}
