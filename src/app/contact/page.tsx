import type { Metadata } from "next";
import { PublicShell } from "@/components/public-shell";
import { ContactForm } from "./contact-form";

export const metadata: Metadata = { title: "Contact Chiptrakk Support", description: "Contact the Chiptrakk customer support team for help with advertising campaigns, hosted ads, accounts and orders.", alternates: { canonical: "/contact" }, openGraph: { title: "Contact Chiptrakk Support", description: "Contact the Chiptrakk customer support team for help with advertising campaigns, hosted ads, accounts and orders.", url: "/contact", type: "website" } };

export default function ContactPage() {
  return <PublicShell><section className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
    <p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">Customer support</p>
    <h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy-950 sm:text-4xl">Contact Chiptrakk Ads</h1>
    <p className="mt-3 text-sm leading-6 text-navy-700/70">Send our customer service team a message. Include your campaign or order reference where relevant, but never include passwords or full payment-card details.</p>
    <div className="mt-8 rounded-2xl border border-navy-100 bg-white p-6 shadow-sm sm:p-8"><ContactForm /></div>
  </section></PublicShell>;
}
