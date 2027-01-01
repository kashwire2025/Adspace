import type { Metadata, Viewport } from "next";

import { PwaRegister } from "@/components/pwa-register";
import { CookieConsent } from "@/components/cookie-consent";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "https://chiptrakk.com"),
  applicationName: "Chiptrakk Ads",
  title: { default: "Chiptrakk Ads", template: "%s | Chiptrakk Ads" },
  description: "Chiptrakk Ads is an advertising platform for managing campaigns and discovering hosted advertisements.",
  icons: { icon: "/icon.svg", apple: "/icon-192.png" },
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Chiptrakk Ads" },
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
