"use client";

import { useState } from "react";
import Link from "next/link";

export function RegisterForm() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(formData: FormData) {
    setPending(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name"),
          email: formData.get("email"),
          password: formData.get("password"),
          termsAccepted: formData.get("termsAccepted") === "on",
        }),
        cache: "no-store",
      });
      const result = await response.json().catch(() => ({})) as { message?: string; error?: string };
      if (!response.ok) {
        setError(result.error ?? "We could not create your account. Please try again.");
      } else {
        setMessage(result.message ?? "If your account can be created, a verification email will arrive shortly.");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-navy-100 bg-white p-6 shadow-sm sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight text-navy-950">Create your Adspace account</h1>
      <p className="mt-2 text-sm text-navy-700/70">Set up your account to start organizing advertising campaigns.</p>
      {message ? (
        <div className="mt-6 rounded-lg bg-mist-50 px-4 py-3 text-sm text-navy-950" role="status">
          {message}
          <p className="mt-2">Check your inbox for the verification link before signing in.</p>
        </div>
      ) : (
        <form action={submit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-navy-950">Full name</label>
            <input id="name" name="name" type="text" required maxLength={80} autoComplete="name"
              className="mt-1.5 w-full rounded-lg border border-navy-100 px-3 py-2.5 text-sm text-navy-950 outline-none focus:border-navy-700 focus:ring-2 focus:ring-navy-700/20" />
          </div>
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-navy-950">Email</label>
            <input id="email" name="email" type="email" required maxLength={254} autoComplete="email" autoCapitalize="none" spellCheck={false}
              className="mt-1.5 w-full rounded-lg border border-navy-100 px-3 py-2.5 text-sm text-navy-950 outline-none focus:border-navy-700 focus:ring-2 focus:ring-navy-700/20" />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-navy-950">Password</label>
            <input id="password" name="password" type="password" required minLength={12} maxLength={128} autoComplete="new-password"
              className="mt-1.5 w-full rounded-lg border border-navy-100 px-3 py-2.5 text-sm text-navy-950 outline-none focus:border-navy-700 focus:ring-2 focus:ring-navy-700/20" />
            <p className="mt-1 text-xs text-navy-700/60">Use at least 12 characters.</p>
          </div>
          <label className="flex items-start gap-2 text-sm text-navy-700/80">
            <input name="termsAccepted" type="checkbox" required className="mt-1" />
            <span>I agree to the Adspace terms and conditions.</span>
          </label>
          {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
          <button type="submit" disabled={pending}
            className="w-full rounded-lg bg-navy-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60">
            {pending ? "Creating account..." : "Create Account"}
          </button>
        </form>
      )}
      <p className="mt-6 text-center text-sm text-navy-700/70">
        Already have an account? <Link href="/login" className="font-semibold text-navy-950 underline underline-offset-4">Sign in</Link>
      </p>
    </div>
  );
}
