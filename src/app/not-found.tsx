import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-white px-4">
      <div className="max-w-md text-center">
        <p className="text-sm font-semibold uppercase tracking-wider text-navy-700/60">
          404
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-navy-950">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-navy-700/70">
          The page you requested does not exist or has moved.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex rounded-lg bg-navy-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-800"
        >
          Back to home
        </Link>
      </div>
    </div>
  );
}
