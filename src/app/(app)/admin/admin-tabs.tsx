"use client";

import { useState } from "react";
import Link from "next/link";

import type { OrderStatus } from "@/lib/db/schema";
import { StatusBadge } from "@/components/status-badge";
import { formatCents, formatDate } from "@/lib/utils";

type Platform = { platformKey: string; displayName: string; isActive: boolean; updatedAt: Date };
type Staff = {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  createdAt: Date;
  allowedTasks: string[];
  locked: boolean;
};
type Order = {
  id: string;
  platformKey: string;
  status: string;
  totalChargedCents: number;
  currency: string;
  createdAt: Date;
  userId: string;
};

const TASKS = ["review_orders", "launch_campaigns", "settle_refunds"] as const;

export function AdminTabs({
  platforms: initialPlatforms,
  staff: initialStaff,
  orders,
}: {
  platforms: Platform[];
  staff: Staff[];
  orders: Order[];
}) {
  const [tab, setTab] = useState<"platforms" | "staff" | "orders">("platforms");
  const [platforms, setPlatforms] = useState(initialPlatforms);
  const [staff, setStaff] = useState(initialStaff);
  const [toast, setToast] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  async function togglePlatform(key: string, next: boolean) {
    const prev = platforms.find((p) => p.platformKey === key)?.isActive ?? false;
    // optimistic
    setPlatforms((ps) =>
      ps.map((p) => (p.platformKey === key ? { ...p, isActive: next } : p)),
    );
    try {
      const res = await fetch(`/api/admin/platforms/${encodeURIComponent(key)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ is_active: next }),
      });
      if (!res.ok) throw new Error(await res.text());
    } catch {
      // rollback
      setPlatforms((ps) =>
        ps.map((p) => (p.platformKey === key ? { ...p, isActive: prev } : p)),
      );
      showToast(`Failed to update ${key}`);
    }
  }

  async function onCreateStaff(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (creating) return;
    setCreating(true);
    const form = e.currentTarget;
    const fd = new FormData(form);
    const body = {
      email: String(fd.get("email") ?? "").trim(),
      name: String(fd.get("name") ?? "").trim(),
      password: String(fd.get("password") ?? ""),
      role: String(fd.get("role") ?? "staff"),
      allowed_tasks: fd.getAll("tasks"),
    };
    try {
      const res = await fetch("/api/admin/staff", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const raw: unknown = await res.json().catch(() => ({}));
      const json =
        raw && typeof raw === "object"
          ? (raw as { error?: string; email?: string })
          : {};
      if (!res.ok) throw new Error(json.error ?? "Failed");
      showToast(`Verification email sent to ${json.email ?? "the new account"}`);
      form.reset();
      // reload to reflect new staff
      window.location.reload();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed");
    } finally {
      setCreating(false);
    }
  }

  async function lifecycle(id: string, action: "revoke" | "suspend" | "delete") {
    const method = action === "delete" ? "DELETE" : "POST";
    const path =
      action === "revoke"
        ? `/api/admin/staff/${id}/revoke`
        : action === "suspend"
          ? `/api/admin/staff/${id}/suspend`
          : `/api/admin/staff/${id}`;
    const res = await fetch(path, { method });
    const raw: unknown = await res.json().catch(() => ({}));
    const json =
      raw && typeof raw === "object"
        ? (raw as { error?: string })
        : {};
    if (!res.ok) {
      showToast(json.error ?? `Failed to ${action}`);
      return;
    }
    showToast(`${action} succeeded`);
    if (action === "delete") {
      setStaff((s) => s.filter((x) => x.id !== id));
    } else {
      setStaff((s) =>
        s.map((x) =>
          x.id === id
            ? { ...x, status: action === "suspend" ? "suspended" : x.status }
            : x,
        ),
      );
    }
  }

  return (
    <div className="space-y-6">
      {toast ? (
        <div className="fixed right-4 top-4 z-50 rounded-xl bg-navy-950 px-4 py-2 text-sm font-medium text-white shadow-lg">
          {toast}
        </div>
      ) : null}

      <div className="flex gap-2 border-b border-navy-100">
        {(["platforms", "staff", "orders"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize transition ${
              tab === t
                ? "border-b-2 border-navy-950 text-navy-950"
                : "text-navy-700/60 hover:text-navy-950"
            }`}
          >
            {t === "staff" ? "Staff & roles" : t}
          </button>
        ))}
      </div>

      {tab === "platforms" ? (
        <section className="space-y-3">
          <p className="text-sm text-navy-700/70">
            Toggle platforms on or off. Disabled platforms vanish from campaign
            intake immediately.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {platforms.map((p) => (
              <div
                key={p.platformKey}
                className="flex items-center justify-between rounded-2xl border border-navy-100 bg-white px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-navy-950">
                    {p.displayName}
                  </p>
                  <p className="text-xs text-navy-700/60">{p.platformKey}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={p.isActive}
                  onClick={() => togglePlatform(p.platformKey, !p.isActive)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
                    p.isActive ? "bg-emerald-500" : "bg-navy-200"
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                      p.isActive ? "translate-x-5" : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {tab === "staff" ? (
        <section className="space-y-6">
          <form
            onSubmit={onCreateStaff}
            className="space-y-4 rounded-2xl border border-navy-100 bg-white p-5"
          >
            <h2 className="text-base font-semibold text-navy-950">
              Provision staff / admin
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                name="name"
                required
                placeholder="Full name"
                className="rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm"
              />
              <input
                name="email"
                type="email"
                required
                placeholder="email@example.com"
                className="rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm"
              />
              <input
                name="password"
                type="password"
                required
                minLength={12}
                placeholder="Strong password (12+ chars)"
                className="rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm"
              />
              <select
                name="role"
                required
                defaultValue="staff"
                className="rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm"
              >
                <option value="staff">Staff</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-3">
              {TASKS.map((t) => (
                <label key={t} className="flex items-center gap-2 text-sm text-navy-950">
                  <input type="checkbox" name="tasks" value={t} className="h-4 w-4" />
                  {t.replace(/_/g, " ")}
                </label>
              ))}
            </div>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-2 rounded-xl bg-navy-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {creating ? "Creating…" : "Create account"}
            </button>
          </form>

          <div className="overflow-x-auto rounded-2xl border border-navy-100 bg-white">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-mist-50 text-xs uppercase tracking-wide text-navy-700/60">
                <tr>
                  <th className="px-5 py-3 font-medium">Name</th>
                  <th className="px-5 py-3 font-medium">Email</th>
                  <th className="px-5 py-3 font-medium">Role</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Tasks</th>
                  <th className="px-5 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-100/70">
                {staff.map((s) => (
                  <tr key={s.id}>
                    <td className="px-5 py-3 font-medium text-navy-950">{s.name}</td>
                    <td className="px-5 py-3 text-navy-700/70">{s.email}</td>
                    <td className="px-5 py-3">
                      <span className="rounded-full bg-navy-100 px-2 py-0.5 text-xs font-medium text-navy-900">
                        {s.role}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          s.status === "active"
                            ? "bg-emerald-50 text-emerald-800"
                            : s.status === "suspended"
                              ? "bg-amber-50 text-amber-800"
                              : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-navy-700/70">
                      {s.allowedTasks.length ? s.allowedTasks.join(", ") : "—"}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => lifecycle(s.id, "revoke")}
                          className="rounded-lg border border-navy-200 bg-white px-2.5 py-1 text-xs font-medium text-navy-950 transition hover:bg-mist-50"
                        >
                          Revoke
                        </button>
                        <button
                          type="button"
                          onClick={() => lifecycle(s.id, "suspend")}
                          className="rounded-lg border border-amber-200 bg-white px-2.5 py-1 text-xs font-medium text-amber-800 transition hover:bg-amber-50"
                        >
                          Suspend
                        </button>
                        <button
                          type="button"
                          onClick={() => lifecycle(s.id, "delete")}
                          className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 transition hover:bg-red-50"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {tab === "orders" ? (
        <section className="overflow-x-auto rounded-2xl border border-navy-100 bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-mist-50 text-xs uppercase tracking-wide text-navy-700/60">
              <tr>
                <th className="px-5 py-3 font-medium">Order</th>
                <th className="px-5 py-3 font-medium">Platform</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Amount due / paid</th>
                <th className="px-5 py-3 font-medium">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-100/70">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="px-5 py-3">
                    <Link
                      href={`/campaigns/${o.id}`}
                      className="font-medium text-navy-950 hover:underline"
                    >
                      {o.id.slice(0, 8)}
                    </Link>
                  </td>
                  <td className="px-5 py-3 text-navy-700/70">{o.platformKey}</td>
                  <td className="px-5 py-3">
                    <StatusBadge status={o.status as OrderStatus} />
                  </td>
                  <td className="px-5 py-3 text-navy-950">
                    {o.status === "pending_payment" ? formatCents(o.totalChargedCents, "USD") : formatCents(o.totalChargedCents, o.currency)}
                  </td>
                  <td className="px-5 py-3 text-navy-700/70">
                    {formatDate(o.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}
    </div>
  );
}