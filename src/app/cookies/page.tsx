import type { Metadata } from "next";
import { PublicShell } from "@/components/public-shell";

export const metadata: Metadata = { title: "Cookie Policy", description: "Learn how Chiptrakk uses essential site storage and how to manage optional cookie preferences.", alternates: { canonical: "/cookies" }, openGraph: { title: "Cookie Policy", description: "Learn how Chiptrakk uses essential site storage and how to manage optional cookie preferences.", url: "/cookies", type: "article" } };

export default function CookiesPage() {
  return <PublicShell><article className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
    <p className="text-xs font-semibold uppercase tracking-wider text-navy-700/60">Legal</p>
    <h1 className="mt-2 text-3xl font-semibold tracking-tight text-navy-950 sm:text-4xl">Cookie Policy</h1>
    <p className="mt-2 text-sm text-navy-700/60">Last updated: December 2026</p>
    <div className="mt-8 space-y-6 text-sm leading-7 text-navy-700/85">
      <section><h2 className="text-lg font-semibold text-navy-950">What cookies are</h2><p>Cookies are small text files stored by a website in your browser. Similar technologies may store preferences locally on your device. This policy explains the categories available in Chiptrakk Ads's cookie controls.</p></section>
      <section><h2 className="text-lg font-semibold text-navy-950">Essential storage</h2><p>Essential cookies and local storage are used for core site operation, security, authentication, fraud prevention and remembering your cookie choices. These functions cannot be switched off in the cookie preference tool because the service cannot operate securely without them.</p></section>
      <section><h2 className="text-lg font-semibold text-navy-950">Optional analytics and marketing</h2><p>Analytics technologies may help us understand how visitors use the site. Marketing technologies may help measure advertising or deliver relevant marketing. These optional categories are off by default and must not be activated unless you affirmatively consent. At present, the consent controls do not themselves install a third-party analytics or marketing vendor. If such services are added, this policy and the vendor information will be updated before activation.</p></section>
      <section><h2 className="text-lg font-semibold text-navy-950">Managing your choices</h2><p>You can accept all optional categories, reject them, or choose analytics and marketing separately in the cookie banner. Your choice is stored so we can remember it. You can reopen the cookie settings from the site footer. You can also clear cookies and site storage in your browser, although doing so may sign you out or reset your preferences.</p></section>
      <section><h2 className="text-lg font-semibold text-navy-950">Changes and contact</h2><p>We may update this policy when our technology or legal obligations change. For questions, please use Chiptrakk Ads <a className="font-semibold underline" href="/contact">Contact Us form</a>.</p></section>
    </div>
  </article></PublicShell>;
}
