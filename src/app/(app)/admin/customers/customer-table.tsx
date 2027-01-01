"use client";

import { useState } from "react";
import { formatDate } from "@/lib/utils";

type Customer = {
  id: string;
  name: string;
  email: string;
  status: string;
  emailVerifiedAt: Date | null;
  createdAt: Date;
};

export function CustomerTable({ customers }: { customers: Customer[] }) {
  const [rows, setRows] = useState(customers);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function changeStatus(customer: Customer, status: "active" | "suspended") {
    const action = status === "suspended" ? "suspend" : "restore";
    if (!window.confirm(`Are you sure you want to ${action} ${customer.name}'s account?`)) return;

    setBusyId(customer.id);
    setNotice(null);
    try {
      const response = await fetch(`/api/admin/customers/${encodeURIComponent(customer.id)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const result: unknown = await response.json().catch(() => ({}));
      const error = result && typeof result === "object" && "error" in result
        ? String((result as { error?: unknown }).error ?? "")
        : "";
      if (!response.ok) throw new Error(error || "The account could not be updated.");

      setRows((current) => current.map((row) => row.id === customer.id ? { ...row, status } : row));
      setNotice(`${customer.name}'s account was ${status === "active" ? "restored" : "suspended"}.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The account could not be updated.");
    } finally {
      setBusyId(null);
    }
  }

  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-navy-100 bg-white px-5 py-12 text-center">
        <p className="font-semibold text-navy-950">No customer accounts found</p>
        <p className="mt-1 text-sm text-navy-700/70">New customer registrations will appear here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {notice ? (
        <p role="status" aria-live="polite" className="rounded-xl border border-navy-100 bg-white px-4 py-3 text-sm text-navy-800">
          {notice}
        </p>
      ) : null}
      <div className="overflow-x-auto rounded-2xl border border-navy-100 bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-mist-50 text-xs uppercase tracking-wide text-navy-700/60">
            <tr>
              <th className="px-5 py-3 font-medium">Customer</th>
              <th className="px-5 py-3 font-medium">Email verification</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium">Joined</th>
              <th className="px-5 py-3 font-medium">Account access</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-navy-100/70">
            {rows.map((customer) => (
              <tr key={customer.id}>
                <td className="px-5 py-3">
                  <p className="font-semibold text-navy-950">{customer.name}</p>
                  <p className="mt-0.5 text-xs text-navy-700/70">{customer.email}</p>
                </td>
                <td className="px-5 py-3">
                  {customer.emailVerifiedAt ? (
                    <span className="text-xs font-medium text-emerald-700">Verified</span>
                  ) : (
                    <span className="text-xs font-medium text-amber-700">Not verified</span>
                  )}
                </td>
                <td className="px-5 py-3">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${customer.status === "active" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
                    {customer.status}
                  </span>
                </td>
                <td className="px-5 py-3 text-navy-700/70">{formatDate(customer.createdAt)}</td>
                <td className="px-5 py-3">
                  {customer.status === "suspended" ? (
                    <button
                      type="button"
                      disabled={busyId === customer.id}
                      onClick={() => changeStatus(customer, "active")}
                      className="rounded-lg border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50"
                    >
                      {busyId === customer.id ? "Updating…" : "Restore"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === customer.id}
                      onClick={() => changeStatus(customer, "suspended")}
                      className="rounded-lg border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-50"
                    >
                      {busyId === customer.id ? "Updating…" : "Suspend"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
