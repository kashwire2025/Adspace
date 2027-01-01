"use client";

import Link from "next/link";
import { useState } from "react";

import { HOSTED_AD_CATEGORIES } from "@/lib/hosted-ads/pricing";

const navigationGroups = [
  {
    title: "Explore Chiptrakk Ads",
    links: [
      { href: "/#features", label: "Product" },
      { href: "/#platforms", label: "Platforms" },
      { href: "/#pricing", label: "Pricing" },
      { href: "/#contact", label: "Contact" },
      { href: "/contact", label: "Customer support" },
    ],
  },
  {
    title: "Advertising",
    links: [
      { href: "/ads", label: "Browse all hosted ads" },
      { href: "/ads/new", label: "Advertise on Chiptrakk Ads" },
      { href: "/advertising-policy", label: "Advertising policy" },
    ],
  },
  {
    title: "Your account",
    links: [
      { href: "/login", label: "Sign in" },
      { href: "/register", label: "Create account" },
    ],
  },
  {
    title: "Policies",
    links: [
      { href: "/terms", label: "Terms & Conditions" },
      { href: "/cookies", label: "Cookie policy" },
    ],
  },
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
          <div className="mx-auto grid max-h-[calc(100dvh-4rem)] w-full max-w-6xl grid-cols-1 gap-x-10 gap-y-7 overflow-y-auto px-4 py-6 sm:grid-cols-2 sm:px-6 lg:grid-cols-3 lg:px-8">
            {navigationGroups.map((group) => (
              <section key={group.title} aria-labelledby={`menu-${group.title.replaceAll(" ", "-").toLowerCase()}`}>
                <h2 id={`menu-${group.title.replaceAll(" ", "-").toLowerCase()}`} className="mb-2 text-xs font-bold uppercase tracking-wider text-navy-700/55">{group.title}</h2>
                <ul className="space-y-1">
                  {group.links.map((item) => (
                    <li key={item.href}>
                      <Link href={item.href} onClick={() => setOpen(false)} className="block rounded-lg px-2 py-2 text-sm font-medium text-navy-800 transition hover:bg-navy-50 hover:text-navy-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500">{item.label}</Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}

            <section className="sm:col-span-2 lg:col-span-2" aria-labelledby="menu-ad-categories">
              <h2 id="menu-ad-categories" className="mb-2 text-xs font-bold uppercase tracking-wider text-navy-700/55">Advertising categories</h2>
              <p className="mb-3 text-xs text-navy-700/65">Choose a category to browse matching sponsored listings.</p>
              <ul className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                {HOSTED_AD_CATEGORIES.map((category) => (
                  <li key={category.id}>
                    <Link href={`/ads?category=${category.id}`} onClick={() => setOpen(false)} className="block rounded-lg px-2 py-2 text-sm font-medium text-navy-800 transition hover:bg-navy-50 hover:text-navy-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500">{category.label}</Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </nav>
      )}
    </header>
  );
}
