import Link from "next/link";
import { AppMobileMenu } from "./app-mobile-menu";
import type { ReactNode } from "react";

import { logout } from "@/lib/actions/auth";
import type { AuthUser } from "@/lib/auth/session";

const navItems = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/orders", label: "External campaigns" },
  { href: "/hosted-ads", label: "My hosted ads" },
  { href: "/hosted-ads/analytics", label: "Hosted ad analytics" },
  { href: "/campaigns/new", label: "Advertise on platforms" },
  { href: "/ads", label: "Browse hosted ads" },
  { href: "/ads#categories", label: "Hosted ad categories" },
  { href: "/ads/new", label: "Publish a hosted ad" },
  { href: "/admin/hosted-ads", label: "Hosted ad moderation" },
  { href: "/contact", label: "Contact support" },
  { href: "/terms", label: "Terms & Conditions" },
  { href: "/cookies", label: "Cookie Policy" },
  { href: "/admin", label: "Owner console", ownerOnly: true },
  { href: "/admin/customers", label: "Customers", ownerOnly: true },
  { href: "/admin/orders", label: "All orders", ownerOnly: true },
  { href: "/admin/audit", label: "Audit log", ownerOnly: true },
];

const roleLabels: Record<AuthUser["role"], string> = {
  owner: "Owner",
  admin: "Admin",
  staff: "Staff",
  user: "User",
};

export function AppShell({
  user,
  children,
  ownerPortal = false,
}: {
  user: AuthUser;
  children: ReactNode;
  ownerPortal?: boolean;
}) {
  return (
    <div className="min-h-dvh bg-mist-50">
      <div className="lg:grid lg:min-h-dvh lg:grid-cols-[17rem_1fr]">
        <aside className="bg-navy-950 text-white">
          <div className="flex items-center justify-between px-4 py-4 lg:px-5 lg:py-6">
            <Link href={ownerPortal ? "/admin" : "/dashboard"} className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="grid h-9 w-9 place-items-center rounded-lg bg-white text-sm font-bold text-navy-950"
              >
                CA
              </span>
              <span className="text-base font-semibold tracking-tight">
                Chiptrakk Ads
              </span>
            </Link>
            <div className="lg:hidden"><AppMobileMenu items={navItems
              .filter((item) => ownerPortal ? item.href.startsWith("/admin") : (!("ownerOnly" in item) || user.role === "owner"))
              .filter((item) => ownerPortal || item.href !== "/admin/hosted-ads" || user.role === "owner" || user.role === "admin")} /></div>
          </div>

          <nav className="hidden gap-1 overflow-x-auto px-3 pb-3 lg:flex lg:flex-col lg:px-5 lg:pb-10">
            {navItems
              .filter((item) => ownerPortal
                ? item.href.startsWith("/admin")
                : (!("ownerOnly" in item) || user.role === "owner"))
              .filter((item) => ownerPortal || item.href !== "/admin/hosted-ads" || user.role === "owner" || user.role === "admin")
              .map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-white/70 transition hover:bg-white/10 hover:text-white lg:whitespace-normal"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="hidden border-t border-white/10 px-5 py-5 lg:block">
            <p className="text-xs font-medium uppercase tracking-wider text-white/40">
              Signed in
            </p>
            <p className="mt-1 truncate text-sm font-semibold">{user.name}</p>
            <p className="truncate text-sm text-white/60">{user.email}</p>
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="inline-flex rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium text-white/80">
                {roleLabels[user.role]}
              </span>
              <form action={logout}>
                <button
                  type="submit"
                  className="text-sm font-medium text-white/70 transition hover:text-white"
                >
                  Sign out
                </button>
              </form>
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-col">
          <main
            id="main"
            className="flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8"
          >
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
