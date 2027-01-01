"use client";

import Link from "next/link";
import { useState } from "react";

const navigationLinks = [
  { href: "/", label: "Home" },
  { href: "/ads", label: "Browse Ads" },
  { href: "/advertise", label: "Advertise" },
  { href: "/campaigns/new", label: "Advertise on platforms" },
  { href: "/ads/new", label: "Publish a hosted ad" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/contact", label: "Contact & Support" },
  { href: "/login", label: "Sign in" },
  { href: "/register", label: "Create Account", prominent: true },
];

export function PublicHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-navy-100 bg-white/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" onClick={() => setOpen(false)} className="flex items-center gap-2.5">
          <span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-lg bg-navy-950 text-[10px] font-extrabold tracking-tight text-white">CA</span>
          <span className="text-base font-semibold tracking-tight text-navy-950">Chiptrakk Ads</span>
        </Link>

        <button
          type="button"
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={open}
          aria-controls="site-navigation-menu"
          onClick={() => setOpen((value) => !value)}
          className="inline-flex items-center gap-2 rounded-xl border border-navy-200 px-3 py-2 text-sm font-semibold text-navy-950 transition hover:bg-navy-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500"
        >
          <span className="flex h-4 w-5 flex-col justify-between" aria-hidden="true">
            <span className={`h-0.5 w-5 rounded bg-current transition ${open ? "translate-y-[7px] rotate-45" : ""}`} />
            <span className={`h-0.5 w-5 rounded bg-current transition ${open ? "opacity-0" : ""}`} />
            <span className={`h-0.5 w-5 rounded bg-current transition ${open ? "-translate-y-[7px] -rotate-45" : ""}`} />
          </span>
          Menu
        </button>
      </div>

      {open && (
        <nav id="site-navigation-menu" aria-label="Site navigation" className="border-t border-navy-100 bg-white shadow-xl">
          <div className="mx-auto max-h-[calc(100dvh-4rem)] w-full max-w-6xl overflow-y-auto px-4 py-4 sm:px-6 lg:px-8">
            <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-4">
              {navigationLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={item.prominent
                      ? "block rounded-lg bg-navy-950 px-3 py-3 text-sm font-semibold text-white transition hover:bg-navy-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500"
                      : "block rounded-lg px-3 py-3 text-sm font-medium text-navy-800 transition hover:bg-navy-50 hover:text-navy-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500"}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-3 border-t border-navy-100 pt-3 text-xs text-navy-700/60">
              Browse all advertising categories on the <Link href="/ads#categories" onClick={() => setOpen(false)} className="font-semibold text-navy-800 underline underline-offset-2">Browse Ads</Link> page.
            </p>
          </div>
        </nav>
      )}
    </header>
  );
}
