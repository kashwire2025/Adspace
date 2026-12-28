import { requireUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
export const dynamic = "force-dynamic";
export default async function AdminPlatformsPage() {
  const user = await requireUser();
  if (user.role !== "owner") redirect("/dashboard");
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <h1 className="text-2xl font-semibold text-navy-950">Platforms</h1>
      <p className="text-sm text-navy-700/70">Toggle platforms via /admin tabs.</p>
      <a href="/admin" className="text-sm font-semibold text-navy-700 underline">Back to admin</a>
    </div>
  );
}
