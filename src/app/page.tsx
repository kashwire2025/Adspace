import type { Metadata } from "next";
import Link from "next/link";
import { asc } from "drizzle-orm";

import { PublicShell } from "@/components/public-shell";
import { PricingCalculator, PricingTiers } from "@/components/pricing-calculator";
import { getDb } from "@/lib/db/client";
import { platformConfigs } from "@/lib/db/schema";
import { HOSTED_AD_CATEGORIES } from "@/lib/hosted-ads/pricing";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: { title: "Advertising Campaigns Across Leading Platforms", description: "Plan and manage advertising campaigns across supported platforms with clear budgets, transparent fees and connected campaign orders.", url: "/", type: "website" },
  title: "Advertising Campaigns Across Leading Platforms",
  description:
    "Plan and manage advertising campaigns across supported platforms with clear budgets, transparent fees and connected campaign orders.",
};

const features = [
  {
    title: "Clear campaign budgets",
    copy: "See your advertising budget and applicable fees before placing a campaign order.",
  },
  {
    title: "Campaigns in one place",
    copy: "Organize campaign details, destinations, creative assets, and targeting information in one account.",
  },
  {
    title: "Order-level records",
    copy: "Keep campaign spend, payment status, and order updates connected in one place.",
  },
];

type Platform = { platformKey: string; displayName: string; isActive: boolean };

const platformDomains: Record<string, string> = {
  meta_whatsapp: "whatsapp.com",
  meta_fb: "facebook.com",
  google_search: "google.com",
  meta_ig: "instagram.com",
  tiktok: "tiktok.com",
  youtube: "youtube.com",
  linkedin: "linkedin.com",
  pinterest: "pinterest.com",
  reddit: "reddit.com",
  snapchat: "snapchat.com",
  x: "x.com",
};

async function getPlatforms(): Promise<Platform[]> {
  try {
    return await getDb()
      .select({
        platformKey: platformConfigs.platformKey,
        displayName: platformConfigs.displayName,
        isActive: platformConfigs.isActive,
      })
      .from(platformConfigs)
      .orderBy(asc(platformConfigs.displayName));
  } catch (error) {
    console.error("Homepage platform configuration unavailable", error);
    return [];
  }
}

export default async function HomePage() {
  const platforms = await getPlatforms();
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "Chiptrakk",
      url: "https://chiptrakk.com",
      logo: "https://chiptrakk.com/icon-512.png",
      description: "Advertising campaign services and a hosted sponsored-ad marketplace.",
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Chiptrakk",
      url: "https://chiptrakk.com",
      inLanguage: "en",
    },
  ];
  return (
    <PublicShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <section className="bg-navy-950 text-white">
        <div className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <div className="max-w-3xl">
            <p className="inline-flex items-center rounded-full border border-white/20 px-3 py-1 text-xs font-medium uppercase tracking-wider text-white/70">
              Pay-per-campaign advertising
            </p>
            <h1 className="mt-6 text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">
              Every campaign starts with a clear budget.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-relaxed text-white/70 sm:text-lg">
              Reach your audience across the platforms they use every day.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/register"
                className="inline-flex items-center justify-center rounded-lg bg-white px-5 py-3 text-sm font-semibold text-navy-950 transition hover:bg-navy-50"
              >
                Create Account
              </Link>
              <Link
                href="/advertise"
                className="inline-flex items-center justify-center rounded-lg border border-white/25 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Advertising options
              </Link>
              <a
                href="#platforms"
                className="inline-flex items-center justify-center rounded-lg border border-white/25 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Explore platforms
              </a>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="bg-white">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">Why Chiptrakk Ads</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-navy-950 sm:text-4xl">
              Control is the product.
            </h2>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <div key={feature.title} className="rounded-2xl border border-navy-100 bg-mist-50/70 p-6">
                <h3 className="text-base font-semibold text-navy-950">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-navy-700/70">{feature.copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="categories" className="bg-mist-50/60">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">Browse by category</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-navy-950 sm:text-4xl">Find ads that match your interests.</h2>
              <p className="mt-3 text-sm leading-relaxed text-navy-700/70">Explore sponsored listings across our advertising categories.</p>
            </div>
            <Link href="/ads#categories" className="text-sm font-semibold text-navy-950 underline underline-offset-4">View all ads</Link>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {HOSTED_AD_CATEGORIES.map((category) => (
              <Link
                key={category.id}
                href={`/ads?category=${category.id}#categories`}
                className="rounded-xl border border-navy-100 bg-white px-4 py-4 text-sm font-semibold text-navy-900 shadow-sm transition hover:border-navy-300 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500"
              >
                {category.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section id="platforms" className="bg-mist-50/60">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">Platforms</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-navy-950 sm:text-4xl">
              Advertise across leading platforms.
            </h2>
          </div>
          {platforms.length ? (
            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {platforms.map((platform) => {
                const domain = platformDomains[platform.platformKey];
                return (
                  <div key={platform.platformKey} className="flex min-h-28 flex-col items-center justify-center gap-3 rounded-xl border border-navy-100 bg-white p-4 text-center shadow-sm">
                    <span className="grid h-12 w-12 place-items-center rounded-xl bg-mist-50">
                      {domain ? (
                        <img
                          src={`https://www.google.com/s2/favicons?domain=${domain}&sz=64`}
                          alt=""
                          width={32}
                          height={32}
                          loading="lazy"
                          className="h-8 w-8 object-contain"
                        />
                      ) : (
                        <span className="text-lg font-bold text-navy-700" aria-hidden="true">
                          {platform.displayName.slice(0, 1)}
                        </span>
                      )}
                    </span>
                    <span className="text-sm font-semibold text-navy-950">{platform.displayName}</span>
                    <span className={platform.isActive
                      ? "rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800"
                      : "rounded-full bg-mist-100 px-2.5 py-1 text-xs font-medium text-navy-700/70"}>
                      {platform.isActive ? "Available" : "Coming soon"}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="mt-8 rounded-xl border border-navy-100 bg-white p-5 text-sm text-navy-700/70">
              Platform availability is temporarily unavailable. Please check back shortly.
            </p>
          )}
        </div>
      </section>

      <section id="pricing" className="bg-white">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">Transparent pricing</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-navy-950 sm:text-4xl">
              Know the fees before you commit.
            </h2>

          </div>
          <div className="mt-8">
            <PricingTiers />
          </div>
          <div className="mt-6">
            <PricingCalculator />
          </div>
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24">
          <div className="flex flex-col gap-6 rounded-2xl bg-navy-950 p-8 text-white sm:p-12 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                Ready to organize your next campaign?
              </h2>

            </div>
            <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
              <Link href="/register" className="inline-flex items-center justify-center rounded-lg bg-white px-5 py-3 text-sm font-semibold text-navy-950 transition hover:bg-navy-50">
                Create Account
              </Link>
              <Link href="/login" className="inline-flex items-center justify-center rounded-lg border border-white/25 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10">
                Sign in
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
