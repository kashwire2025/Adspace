import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { LoginForm } from "@/app/login/login-form";

export const dynamic = "force-dynamic";

export const metadata = {
  robots: { index: false, follow: false, noarchive: true },
  title: "Super Admin sign in",
  description: "Restricted Chiptrakk Ads owner administration sign in.",
};

export default async function OwnerLoginPage() {
  const host = (await headers()).get("host")?.split(":")[0].toLowerCase();
  if (host !== "ctglobal.chiptrakk.com") redirect("/");

  return (
    <main className="flex min-h-dvh items-center justify-center bg-mist-50 px-4 py-12">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-navy-700/60">Chiptrakk Ads</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-navy-950">Owner administration</h1>
          <p className="mt-2 text-sm text-navy-700/70">Secure access for the platform owner only.</p>
        </div>
        <LoginForm next="/admin" ownerPortal />
      </div>
    </main>
  );
}
