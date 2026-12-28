import { requireUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db/client";
import { orders, platformConfigs, staffAssignments, users } from "@/lib/db/schema";
import { AdminTabs } from "./admin-tabs";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await requireUser();
  if (user.role !== "owner") redirect("/dashboard");

  const db = getDb();
  const platforms = await db.select().from(platformConfigs).orderBy(platformConfigs.platformKey);

  const allStaff = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      status: users.status,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(users.createdAt);

  const assignments = await db.select().from(staffAssignments);
  const assignmentMap = new Map(assignments.map((a) => [a.userId, a]));

  const recentOrders = await db
    .select()
    .from(orders)
    .orderBy(orders.createdAt)
    .limit(50);

  const staffWithTasks = allStaff.map((s) => ({
    ...s,
    allowedTasks: (assignmentMap.get(s.id)?.allowedTasks as string[] | undefined) ?? [],
    locked: assignmentMap.get(s.id)?.locked ?? false,
  }));

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">
          Admin control plane
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-navy-950 sm:text-3xl">
          Owner supremacy
        </h1>
        <p className="mt-1 text-sm text-navy-700/70">
          Manage platforms, staff, roles, and orders. Owner-only.
        </p>
      </div>
      <AdminTabs
        platforms={platforms}
        staff={staffWithTasks}
        orders={recentOrders}
      />
    </div>
  );
}