import type { Metadata } from "next";

import Link from "next/link";

import { PublicShell } from "@/components/public-shell";

export const metadata: Metadata = {
  title: "Pay-per-campaign advertising",
  description:
    "Adspace helps advertisers, staff, and finance teams organize campaign orders, staff workflows, and order-level financial records.",
};

const features = [
  {
    title: "Campaign quotes with clear pricing",
    copy: "Ad spend, platform fees, gateway fees, and FX fees are designed to appear as separate line items before checkout, so costs are clear before payment.",
  },
  {
    title: "Staff permissions that follow the job",
    copy: "Assignments scope staff actions for order review, campaign operations, and refund administration, with a locked-by-default safety net.",
  },
  {
    title: "Order-level financial records",
    copy: "Keep campaign spend, payment status, and refund records connected to each order. Live gateway reconciliation and refund transfers require provider integration.",
  },
];

const steps = [
  {
    number: "01",
    title: "Client submits a campaign order",
    copy: "Destination, targeting, creative, spend, currency, and terms are captured in a structured order.",
  },
  {
    number: "02",
    title: "Payment provider confirms payment",
    copy: "The payment workflow is designed to verify signed gateway notifications before an order advances. A live payment provider still needs to be connected.",
  },
  {
    number: "03",
    title: "Staff review and manage the order",
    copy: "Assigned staff can act only within their task permissions. Publishing campaigns to external ad platforms and processing live settlements require those services to be connected.",
  },
];

export default function HomePage() {
  return (
    <PublicShell>
      <section className="bg-navy-950 text-white">
        <div className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <div className="max-w-3xl">
            <p className="inline-flex items-center rounded-full border border-white/20 px-3 py-1 text-xs font-medium uppercase tracking-wider text-white/70">
              Pay-per-campaign, minus the chaos
            </p>
            <h1 className="mt-6 text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">
              Every campaign starts with a clear budget.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-relaxed text-white/70 sm:text-lg">
              Adspace brings advertisers, staff, and finance into one place to
              organize campaign orders, manage assigned work, and keep
              order-level financial records together. Payment and advertising
              platform connections can be enabled as providers are configured.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/login"
                className="inline-flex items-center justify-center rounded-lg bg-white px-5 py-3 text-sm font-semibold text-navy-950 transition hover:bg-navy-50"
              >
                Sign in
              </Link>
              <a
                href="#features"
                className="inline-flex items-center justify-center rounded-lg border border-white/25 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                See how it works
              </a>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="bg-white">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">
              Why Adspace
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-navy-950 sm:text-4xl">
              Control is the product.
            </h2>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="rounded-2xl border border-navy-100 bg-mist-50/70 p-6"
              >
                <h3 className="text-base font-semibold text-navy-950">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-navy-700/70">
                  {feature.copy}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="how" className="bg-mist-50">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">
              Workflow
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-navy-950 sm:text-4xl">
              Three steps from quote to operations.
            </h2>
          </div>
          <ol className="mt-10 grid gap-4 sm:grid-cols-3">
            {steps.map((step) => (
              <li
                key={step.number}
                className="rounded-2xl border border-navy-100 bg-white p-6"
              >
                <span className="text-sm font-semibold text-navy-700/50">
                  {step.number}
                </span>
                <h3 className="mt-3 text-base font-semibold text-navy-950">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-navy-700/70">
                  {step.copy}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="flex flex-col gap-6 rounded-2xl bg-navy-950 p-8 text-white sm:p-12 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                Ready to organize your campaigns with clarity?
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-white/70">
                Sign in to access your dashboard, campaign orders, and assigned
                work.
              </p>
            </div>
            <Link
              href="/login"
              className="inline-flex shrink-0 items-center justify-center rounded-lg bg-white px-5 py-3 text-sm font-semibold text-navy-950 transition hover:bg-navy-50"
            >
              Go to dashboard
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
