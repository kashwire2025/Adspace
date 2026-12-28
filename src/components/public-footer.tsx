import Link from "next/link";

export function PublicFooter() {
  return (
    <footer className="border-t border-navy-100 bg-white">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-6 text-sm text-navy-700/70 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p>&copy; {new Date().getFullYear()} Adspace. All rights reserved.</p>
        <div className="flex gap-4">
          <Link href="/login" className="hover:text-navy-950">
            Sign in
          </Link>
          <a href="mailto:hello@adspace.example" className="hover:text-navy-950">
            Contact
          </a>
        </div>
      </div>
    </footer>
  );
}
