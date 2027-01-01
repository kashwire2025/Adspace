import type { Metadata } from "next";

import { PublicShell } from "@/components/public-shell";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { robots: { index: false, follow: false, noarchive: true },
  title: "Create Account",
  description: "Create a Chiptrakk Ads account.",
};

export default function RegisterPage() {
  return (
    <PublicShell>
      <div className="flex min-h-[60vh] items-center justify-center bg-mist-50/60 px-4 py-12 sm:px-6 lg:px-8">
        <RegisterForm />
      </div>
    </PublicShell>
  );
}
