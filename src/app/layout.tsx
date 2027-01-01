import type { Metadata, Viewport } from "next";

import { PwaRegister } from "@/components/pwa-register";
import { CookieConsent } from "@/components/cookie-consent";
import "./globals.css";

const siteUrl = "https://chiptrakk.com";
const siteDescription =
  "Plan advertising campaigns across supported platforms and publish sponsored listings on Chiptrakk's hosted ad marketplace.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "Chiptrakk",
  title: { default: "Chiptrakk | Advertising Campaigns & Hosted Ads", template: "%s | Chiptrakk" },
  description: siteDescription,
  category: "advertising",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "Chiptrakk",
    title: "Chiptrakk | Advertising Campaigns & Hosted Ads",
    description: siteDescription,
    url: siteUrl,
    locale: "en_US",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Chiptrakk — Advertising campaigns and hosted ads" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Chiptrakk | Advertising Campaigns & Hosted Ads",
    description: siteDescription,
    images: ["/opengraph-image"],
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
  icons: { icon: "/icon.svg", apple: "/icon-192.png" },
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Chiptrakk" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#051a30" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head><meta name="turnstile-site-key" content={process.env.TURNSTILE_SITE_KEY ?? ""} /></head>
      <body className="bg-white font-sans text-navy-950 antialiased">
        <a href="#main" className="sr-only z-50 rounded-lg bg-navy-950 px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:absolute focus:left-4 focus:top-4">Skip to content</a>
        {children}
        <PwaRegister />
        <CookieConsent />
      </body>
    </html>
  );
}
