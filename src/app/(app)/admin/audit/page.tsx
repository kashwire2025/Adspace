import { desc } from "drizzle-orm";

import { requireUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db/client";
import { auditLogs } from "@/lib/db/schema";
import { formatDate, formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AuditLogPage() {
  const user = await requireUser();
  if (user.role !== "owner") redirect("/dashboard");

  const db = getDb();
  const logs = await db
    .select()
    .from(auditLogs)
    .orderBy(desc(auditLogs.createdAt))
    .limit(100);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">
          Audit log
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-navy-950 sm:text-3xl">
          Recent activity
        </h1>
        <p className="mt-1 text-sm text-navy-700/70">
          Last 100 audit records. Append-only.
        </p>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-navy-100 bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-mist-50 text-xs uppercase tracking-wide text-navy-700/60">
            <tr>
              <th className="px-5 py-3 font-medium">When</th>
              <th className="px-5 py-3 font-medium">Actor</th>
              <th className="px-5 py-3 font-medium">Action</th>
              <th className="px-5 py-3 font-medium">Target</th>
              <th className="px-5 py-3 font-medium">Metadata</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-navy-100/70">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="px-5 py-3 text-navy-700/70">
                  {formatDateTime(l.createdAt)}
                </td>
                <td className="px-5 py-3 text-navy-950">
                  {l.actorId ?? "—"}{" "}
                  <span className="text-xs text-navy-700/60">
                    ({l.actorRoleSnapshot})
                  </span>
                </td>
                <td className="px-5 py-3 font-medium text-navy-950">{l.action}</td>
                <td className="px-5 py-3 text-navy-700/70">
                  {l.targetType}:{l.targetId.slice(0, 8)}
                </td>
                <td className="px-5 py-3 font-mono text-xs text-navy-700/60">
                  {JSON.stringify(l.metadataJson)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}