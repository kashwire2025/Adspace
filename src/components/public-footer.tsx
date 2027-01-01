import Link from "next/link";
import { CookieSettingsButton } from "@/components/cookie-settings-button";

export function PublicFooter() {
  return (
    <footer className="border-t border-navy-100 bg-white">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-6 text-sm text-navy-700/70 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p>&copy; {new Date().getFullYear()} Chiptrakk Ads. All rights reserved.</p>
        <nav aria-label="Legal and support" className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link href="/advertise" className="hover:text-navy-950">Advertise</Link>
          <Link href="/contact" className="hover:text-navy-950">Contact Us</Link>
          <Link href="/advertising-policy" className="hover:text-navy-950">Advertising Policy</Link>
          <Link href="/terms" className="hover:text-navy-950">Terms &amp; Conditions</Link>
          <Link href="/cookies" className="hover:text-navy-950">Cookie Policy</Link>
          <CookieSettingsButton />
        </nav>
      </div>
    </footer>
  );
}
