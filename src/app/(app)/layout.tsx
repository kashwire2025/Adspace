import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { requireUser } from "@/lib/auth/session";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  const host = (await headers()).get("host")?.split(":")[0].toLowerCase();
  if (host === "ctglobal.chiptrakk.com" && user.role !== "owner") {
    redirect("/owner-login");
  }

  return <AppShell user={user}>{children}</AppShell>;
}
