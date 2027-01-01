import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public-shell";

export const metadata: Metadata = { title: "Advertise with Chiptrakk Ads", description: "Choose platform advertising or publish a hosted ad on the Chiptrakk marketplace." };

export default function AdvertisePage() {
  return <PublicShell><section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
    <p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">Advertising solutions</p>
    <h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy-950 sm:text-4xl">Choose how you want to advertise</h1>
    <p className="mt-3 max-w-2xl text-sm leading-6 text-navy-700/70">Chiptrakk offers two distinct ways to promote your business. Choose the service that matches your campaign.</p>
    <div className="mt-8 grid gap-5 md:grid-cols-2">
      <article className="flex flex-col rounded-2xl border border-navy-200 bg-white p-6 shadow-sm sm:p-8">
        <span className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">Third-party platforms</span>
        <h2 className="mt-2 text-xl font-semibold text-navy-950">Advertise on platforms</h2>
        <p className="mt-3 flex-1 text-sm leading-6 text-navy-700/75">Prepare a campaign for supported advertising platforms, including Meta, Google, TikTok and YouTube. Submit your budget, creative and audience preferences for review.</p>
        <Link href="/campaigns/new" className="mt-6 inline-flex justify-center rounded-xl bg-navy-950 px-5 py-3 text-sm font-semibold text-white">Create a platform campaign</Link>
      </article>
      <article className="flex flex-col rounded-2xl border border-navy-200 bg-white p-6 shadow-sm sm:p-8">
        <span className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">Chiptrakk marketplace</span>
        <h2 className="mt-2 text-xl font-semibold text-navy-950">Publish a hosted ad</h2>
        <p className="mt-3 flex-1 text-sm leading-6 text-navy-700/75">Publish a sponsored listing directly on the Chiptrakk hosted-ad marketplace. Select categories and choose a 14-day or 30-day placement.</p>
        <Link href="/ads/new" className="mt-6 inline-flex justify-center rounded-xl border border-navy-300 px-5 py-3 text-sm font-semibold text-navy-950 hover:bg-mist-50">Publish a hosted ad</Link>
      </article>
    </div>
  </section></PublicShell>;
}
