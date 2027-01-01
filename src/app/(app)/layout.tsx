import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { robots: { index: false, follow: false, noarchive: true } };

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  const host = (await headers()).get("host")?.split(":")[0].toLowerCase();
  const ownerPortal = host === "ctglobal.chiptrakk.com";
  if (ownerPortal && user.role !== "owner") {
    redirect("/owner-login");
  }

  return <AppShell user={user} ownerPortal={ownerPortal}>{children}</AppShell>;
}
