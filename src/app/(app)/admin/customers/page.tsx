import { and, desc, eq, ilike, isNull, or } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";

import { requireUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import { CustomerTable } from "./customer-table";

export const dynamic = "force-dynamic";

type SearchParams = { q?: string };

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  if (user.role !== "owner") redirect("/dashboard");

  const { q } = await searchParams;
  const query = (q ?? "").trim().slice(0, 100);
  const filters = [eq(users.role, "user"), isNull(users.deletedAt)];
  if (query) {
    filters.push(or(ilike(users.name, `%${query}%`), ilike(users.email, `%${query}%`))!);
  }

  const customers = await getDb()
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      status: users.status,
      emailVerifiedAt: users.emailVerifiedAt,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(and(...filters))
    .orderBy(desc(users.createdAt))
    .limit(100);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">
            Owner administration
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-navy-950 sm:text-3xl">
            Customer accounts
          </h1>
          <p className="mt-1 text-sm text-navy-700/70">
            Search customer accounts, review verification status, and control account access.
          </p>
        </div>
        <Link href="/admin" className="text-sm font-semibold text-navy-700 underline-offset-4 hover:underline">
          Back to owner dashboard
        </Link>
      </div>

      <form method="GET" className="flex flex-col gap-2 rounded-2xl border border-navy-100 bg-white p-4 sm:flex-row">
        <label htmlFor="customer-search" className="sr-only">Search customers</label>
        <input
          id="customer-search"
          name="q"
          type="search"
          defaultValue={query}
          placeholder="Search by customer name or email"
          className="min-w-0 flex-1 rounded-xl border border-navy-200 px-3 py-2.5 text-sm text-navy-950 outline-none focus:border-navy-500"
        />
        <button type="submit" className="rounded-xl bg-navy-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-900">
          Search customers
        </button>
        {query ? (
          <Link href="/admin/customers" className="rounded-xl border border-navy-200 px-4 py-2.5 text-center text-sm font-semibold text-navy-800 hover:bg-mist-50">
            Clear
          </Link>
        ) : null}
      </form>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-navy-950">
            Customer directory
          </h2>
          <p className="text-xs text-navy-700/60">
            Showing up to 100 most recently created accounts
          </p>
        </div>
        <CustomerTable customers={customers} />
      </section>
    </div>
  );
}
