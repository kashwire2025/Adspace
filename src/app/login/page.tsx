import type { Metadata } from "next";

import { PublicShell } from "@/components/public-shell";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { robots: { index: false, follow: false, noarchive: true },
  title: "Sign in",
  description: "Sign in to your Chiptrakk Ads account.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;

  return (
    <PublicShell>
      <div className="flex min-h-[60vh] items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
        <LoginForm next={next ?? "/dashboard"} />
      </div>
    </PublicShell>
  );
}
