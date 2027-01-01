import type { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/session";
import { AppShell } from "./app-shell";
import { PublicFooter } from "./public-footer";
import { PublicHeader } from "./public-header";

export async function PublicShell({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (user) {
    const host = (await headers()).get("host")?.split(":")[0].toLowerCase();
    const ownerPortal = host === "ctglobal.chiptrakk.com";
    if (ownerPortal && user.role !== "owner") redirect("/owner-login");
    return <AppShell user={user} ownerPortal={ownerPortal}>{children}</AppShell>;
  }

  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <PublicHeader />
      <main id="main" className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
