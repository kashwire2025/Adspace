import { requireUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db/client";
import { orders } from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";
import { formatCents, formatDate } from "@/lib/utils";
import { StatusBadge } from "@/components/status-badge";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  const user = await requireUser();
  if (user.role !== "owner") redirect("/dashboard");
  const db = getDb();
  const rows = await db.select().from(orders).orderBy(desc(orders.createdAt)).limit(50);
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <h1 className="text-2xl font-semibold text-navy-950">Orders & Settlements</h1>
      <div className="overflow-x-auto rounded-2xl border border-navy-100 bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-mist-50 text-xs uppercase tracking-wide text-navy-700/60">
            <tr>
              <th className="px-5 py-3 font-medium">Order</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium">Amount due / paid</th>
              <th className="px-5 py-3 font-medium">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-navy-100/70">
            {rows.map((o) => (
              <tr key={o.id}>
                <td className="px-5 py-3">
                  <a href={`/campaigns/${o.id}`} className="font-medium text-navy-950 hover:underline">
                    {o.id.slice(0, 8)}
                  </a>
                </td>
                <td className="px-5 py-3"><StatusBadge status={o.status} /></td>
                <td className="px-5 py-3">{o.status === "pending_payment" ? formatCents(o.commissionCents, "USD") : formatCents(o.totalChargedCents, o.currency)}</td>
                <td className="px-5 py-3 text-navy-700/70">{formatDate(o.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
