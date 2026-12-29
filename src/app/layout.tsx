import type { Metadata, Viewport } from "next";

import { PwaRegister } from "@/components/pwa-register";
import { CookieConsent } from "@/components/cookie-consent";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  applicationName: "Adspace",
  title: { default: "Adspace", template: "%s | Adspace" },
  description: "Adspace is a pay-per-campaign advertising platform with clear spend, platform fees, and settlement controls.",
  icons: { icon: "/icon.svg", apple: "/icon-192.png" },
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Adspace" },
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
