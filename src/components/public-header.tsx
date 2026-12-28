import Link from "next/link";

export function PublicHeader() {
  return (
    <header className="border-b border-navy-100 bg-white/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="grid h-9 w-9 place-items-center rounded-lg bg-navy-950 text-sm font-bold text-white"
          >
            A
          </span>
          <span className="text-base font-semibold tracking-tight text-navy-950">
            Adspace
          </span>
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/#features"
            className="rounded-lg px-3 py-2 text-sm font-medium text-navy-700/80 transition hover:bg-navy-50 hover:text-navy-950"
          >
            Product
          </Link>
          <Link
            href="/#how"
            className="hidden rounded-lg px-3 py-2 text-sm font-medium text-navy-700/80 transition hover:bg-navy-50 hover:text-navy-950 sm:block"
          >
            How it works
          </Link>
          <Link
            href="/login"
            className="ml-2 rounded-lg bg-navy-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-navy-800"
          >
            Sign in
          </Link>
        </nav>
      </div>
    </header>
  );
}
