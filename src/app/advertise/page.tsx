import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public-shell";

export const metadata: Metadata = {
  title: "Advertise Your Business Online | Paid Ads & Sponsored Listings",
  description:
    "Publish paid sponsored listings on Chiptrakk or organize advertising campaigns across supported platforms. Compare Standard and Premium hosted ad options.",
  alternates: { canonical: "/advertise" },
  openGraph: {
    title: "Advertise Your Business Online | Chiptrakk",
    description:
      "Publish sponsored listings and organize advertising campaigns with clear pricing and campaign records.",
    url: "/advertise",
    type: "website",
  },
};

const packages = [
  { name: "Standard", daily: "$5", fourteen: "$70", thirty: "$150", description: "A straightforward sponsored listing for businesses that want to promote a product or service." },
  { name: "Premium", daily: "$15", fourteen: "$210", thirty: "$450", description: "A higher-tier sponsored listing for advertisers seeking stronger placement and visibility." },
];

const categories = [
  "Technology", "Fashion", "Education", "Business", "Entertainment", "Travel",
  "Food", "Real Estate", "Jobs", "Finance", "Insurance", "Professional Services",
];

export default function AdvertisePage() {
  return (
    <PublicShell>
      <section className="bg-navy-950 text-white">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/65">Advertising for businesses and sellers</p>
          <h1 className="mt-4 max-w-4xl text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">
            Advertise your business online with Chiptrakk.
          </h1>
          <p className="mt-6 max-w-3xl text-base leading-relaxed text-white/75 sm:text-lg">
            Publish sponsored listings on the Chiptrakk marketplace or organize paid campaigns across supported advertising platforms. Review the package, fees and order details before you pay.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/register" className="inline-flex items-center justify-center rounded-lg bg-white px-5 py-3 text-sm font-semibold text-navy-950 hover:bg-navy-50">
              Create advertiser account
            </Link>
            <Link href="/ads" className="inline-flex items-center justify-center rounded-lg border border-white/30 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10">
              Browse sponsored ads
            </Link>
          </div>
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-20">
          <article className="rounded-2xl border border-navy-100 bg-mist-50/60 p-6 sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">Option 1</p>
            <h2 className="mt-3 text-2xl font-semibold text-navy-950">Publish a hosted advertisement</h2>
            <p className="mt-3 text-sm leading-6 text-navy-700/80">
              Promote a product, service or business with a paid sponsored listing on Chiptrakk. Choose a category, upload your creative, select a Standard or Premium package and choose a 14-day or 30-day campaign.
            </p>
            <ul className="mt-5 list-disc space-y-2 pl-5 text-sm text-navy-700/80">
              <li>Standard and Premium listing tiers.</li>
              <li>Choose up to five relevant advertising categories.</li>
              <li>Listings are screened before publication.</li>
              <li>Payment is verified before an approved ad goes live.</li>
            </ul>
            <Link href="/register" className="mt-6 inline-flex text-sm font-semibold text-navy-950 underline underline-offset-4">Create an account to publish</Link>
          </article>
          <article className="rounded-2xl border border-navy-100 bg-white p-6 sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">Option 2</p>
            <h2 className="mt-3 text-2xl font-semibold text-navy-950">Organize an external ad campaign</h2>
            <p className="mt-3 text-sm leading-6 text-navy-700/80">
              Plan campaign orders for supported advertising platforms, keep creative and targeting details together, and review the service fee and payment details before submitting an order.
            </p>
            <ul className="mt-5 list-disc space-y-2 pl-5 text-sm text-navy-700/80">
              <li>Choose from the advertising platforms currently enabled on Chiptrakk.</li>
              <li>Set campaign budget and targeting information.</li>
              <li>Keep campaign orders and payment status in one account.</li>
              <li>External platform ad spend is separate from Chiptrakk service fees.</li>
            </ul>
            <Link href="/register" className="mt-6 inline-flex text-sm font-semibold text-navy-950 underline underline-offset-4">Create an account to get started</Link>
          </article>
        </div>
      </section>

      <section className="bg-mist-50/60">
        <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">Hosted advertisement pricing</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-navy-950">Straightforward hosted-ad rates, charged per day.</h2>
            <p className="mt-3 text-sm leading-6 text-navy-700/75">
              Hosted ads are charged by the day in US dollars. Your order total is the daily rate multiplied by the number of days selected. Payment gateway fees are separate and shown at checkout.
            </p>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {packages.map((item) => (
              <article key={item.name} className="rounded-2xl border border-navy-100 bg-white p-6">
                <h3 className="text-xl font-semibold text-navy-950">{item.name}</h3>
                <p className="mt-2 text-sm leading-6 text-navy-700/75">{item.description}</p>
                <p className="mt-5"><strong className="text-3xl text-navy-950">{item.daily}</strong><span className="text-sm text-navy-700/70"> / day</span></p>
                <dl className="mt-5 space-y-2 border-t border-navy-100 pt-4 text-sm">
                  <div className="flex justify-between gap-3"><dt className="text-navy-700/75">14-day calculated total</dt><dd className="font-semibold text-navy-950">{item.fourteen} USD</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-navy-700/75">30-day calculated total</dt><dd className="font-semibold text-navy-950">{item.thirty} USD</dd></div>
                </dl>
              </article>
            ))}
          </div>
          <p className="mt-5 max-w-4xl text-xs leading-5 text-navy-700/65">
            The first category is included. Each additional category is charged daily at 50% of the selected tier's daily rate: $2.50/day per extra category on Standard or $7.50/day per extra category on Premium. You may select up to five categories (one included plus up to four additional categories). Duration totals above are calculated from these daily rates; they are not separate fixed-price packages. Applicable gateway fees are additional and shown at checkout.
          </p>
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">Advertising categories</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-navy-950">Promote products and services in relevant categories.</h2>
            <p className="mt-3 text-sm leading-6 text-navy-700/75">Choose the categories that best describe the advertisement. Relevant categorization helps visitors discover sponsored listings.</p>
          </div>
          <ul className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {categories.map((category) => <li key={category} className="rounded-xl border border-navy-100 bg-white px-4 py-3 text-sm font-medium text-navy-900">{category}</li>)}
          </ul>
          <div className="mt-10 rounded-2xl bg-navy-950 p-7 text-white sm:p-9">
            <h2 className="text-2xl font-semibold">Ready to reach more customers?</h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-white/75">Create your Chiptrakk account to prepare an advertisement, review the applicable fees and follow your order.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/register" className="rounded-lg bg-white px-5 py-3 text-sm font-semibold text-navy-950">Get started</Link>
              <Link href="/contact" className="rounded-lg border border-white/30 px-5 py-3 text-sm font-semibold text-white">Contact support</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-mist-50/60">
        <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <h2 className="text-2xl font-semibold text-navy-950">Frequently asked questions</h2>
          <article>
            <h3 className="font-semibold text-navy-950">Can businesses outside Nigeria and Ghana use Chiptrakk?</h3>
            <p className="mt-2 text-sm leading-6 text-navy-700/75">Chiptrakk can be accessed internationally. However, payment acceptance depends on the payment provider, merchant eligibility and supported transaction currency. Please check the payment details presented at checkout before placing an order.</p>
          </article>
          <article>
            <h3 className="font-semibold text-navy-950">Can I pay in my local currency?</h3>
            <p className="mt-2 text-sm leading-6 text-navy-700/75">Hosted-ad packages are currently priced in US dollars. Local-currency checkout is not available in every market. The payment currency and applicable gateway fees are shown before you authorize payment.</p>
          </article>
          <article>
            <h3 className="font-semibold text-navy-950">Are hosted ads and external advertising campaigns the same?</h3>
            <p className="mt-2 text-sm leading-6 text-navy-700/75">No. Hosted ads are sponsored listings published on Chiptrakk. External campaigns are orders to organize advertising through a supported third-party platform. External platform ad spend is separate from Chiptrakk's service fee.</p>
          </article>
          <article>
            <h3 className="font-semibold text-navy-950">When does a hosted advertisement go live?</h3>
            <p className="mt-2 text-sm leading-6 text-navy-700/75">A hosted advertisement is published only after payment is verified and the advertisement passes the applicable screening and review process. Payment alone does not guarantee approval.</p>
          </article>
        </div>
      </section>
    </PublicShell>
  );
}
