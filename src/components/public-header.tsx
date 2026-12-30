import Link from "next/link";

export function PublicHeader() {
  return (
    <header className="border-b border-navy-100 bg-white/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-lg bg-navy-950 text-[10px] font-extrabold tracking-tight text-white">902</span>
          <span className="text-base font-semibold tracking-tight text-navy-950">902 Ads</span>
        </Link>
        <nav aria-label="Main navigation" className="flex items-center gap-0.5 sm:gap-2">
          <Link href="/#features" className="hidden rounded-lg px-2 py-2 text-sm font-medium text-navy-700/80 transition hover:bg-navy-50 hover:text-navy-950 sm:block">Product</Link>
          <Link href="/#platforms" className="hidden rounded-lg px-2 py-2 text-sm font-medium text-navy-700/80 transition hover:bg-navy-50 hover:text-navy-950 sm:block">Platforms</Link>
          <Link href="/ads" className="rounded-lg px-2 py-2 text-sm font-semibold text-navy-700/80 transition hover:bg-navy-50 hover:text-navy-950">Ads</Link>
          <Link href="/#pricing" className="rounded-lg px-1.5 py-2 text-xs sm:px-2 sm:text-sm font-medium text-navy-700/80 transition hover:bg-navy-50 hover:text-navy-950">Pricing</Link>
          <Link href="/#contact" className="hidden rounded-lg px-2 py-2 text-sm font-medium text-navy-700/80 transition hover:bg-navy-50 hover:text-navy-950 md:block">Contact</Link>
          <Link href="/login" className="ml-1 rounded-lg px-3 py-2 text-sm font-semibold text-navy-950 transition hover:bg-navy-50">Sign in</Link>
          <Link href="/register" className="rounded-lg bg-navy-950 px-3 py-2 text-sm font-semibold text-white transition hover:bg-navy-800 sm:px-4">Create Account</Link>
        </nav>
      </div>
    </header>
  );
}
