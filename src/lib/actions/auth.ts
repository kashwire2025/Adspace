"use server";

import { redirect } from "next/navigation";

import { destroySession, getCurrentUser } from "@/lib/auth/session";

export async function logout(): Promise<void> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  await destroySession();
  redirect("/login");
}
