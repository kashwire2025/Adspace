import { requireUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
export const dynamic = "force-dynamic";
export default async function AdminStaffPage() {
  const user = await requireUser();
  if (user.role !== "owner") redirect("/dashboard");
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <h1 className="text-2xl font-semibold text-navy-950">Staff & Roles</h1>
      <p className="text-sm text-navy-700/70">Manage staff via /admin tabs. Use existing admin endpoints.</p>
      <a href="/admin" className="text-sm font-semibold text-navy-700 underline">Back to admin</a>
    </div>
  );
}
