"use client";

import { useState } from "react";
import Link from "next/link";
import { Turnstile } from "@/components/turnstile";
import { getCountryLabel, ISO_3166_ALPHA2_CODES } from "@/lib/countries";

export function RegisterForm() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaResetKey, setCaptchaResetKey] = useState(0);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (!termsAccepted) { setError("You must accept the Terms & Conditions to create an account."); return; }
    if (!captchaToken) { setError("Complete the security verification before creating your account."); return; }
    setPending(true); setMessage(""); setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"), country: form.get("country"), email: form.get("email"), password: form.get("password"),
          termsAccepted: true, termsVersion: "2026-12-v1", turnstileToken: captchaToken,
        }),
        cache: "no-store",
      });
      const result = await response.json().catch(() => ({})) as { message?: string; error?: string };
      if (!response.ok) setError(result.message ?? result.error ?? "We could not create your account. Please try again.");
      else setMessage(result.message ?? "If your account can be created, a verification email will arrive shortly.");
    } catch { setError("Network error. Please try again."); }
    finally { setPending(false); setCaptchaResetKey((key) => key + 1); }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-navy-100 bg-white p-6 shadow-sm sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight text-navy-950">Create your Chiptrakk Ads account</h1>
      <p className="mt-2 text-sm text-navy-700/70">Set up your account to start organizing advertising campaigns.</p>
      {message ? (
        <div className="mt-6 rounded-lg bg-mist-50 px-4 py-3 text-sm text-navy-950" role="status">
          {message}<p className="mt-2">Check your inbox for the verification link before signing in.</p>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div><label htmlFor="name" className="block text-sm font-medium text-navy-950">Full name</label><input id="name" name="name" type="text" required maxLength={80} autoComplete="name" className="mt-1.5 w-full rounded-lg border border-navy-100 px-3 py-2.5 text-sm text-navy-950 outline-none focus:border-navy-700 focus:ring-2 focus:ring-navy-700/20" /></div>
          <div><label htmlFor="country" className="block text-sm font-medium text-navy-950">Country of residence</label><select id="country" name="country" required defaultValue="" autoComplete="country" className="mt-1.5 w-full rounded-lg border border-navy-100 bg-white px-3 py-2.5 text-sm text-navy-950 outline-none focus:border-navy-700 focus:ring-2 focus:ring-navy-700/20"><option value="" disabled>Select your country</option>{ISO_3166_ALPHA2_CODES.map((code) => <option key={code} value={code}>{getCountryLabel(code)}</option>)}</select></div>
          <div><label htmlFor="email" className="block text-sm font-medium text-navy-950">Email</label><input id="email" name="email" type="email" required maxLength={254} autoComplete="email" autoCapitalize="none" spellCheck={false} className="mt-1.5 w-full rounded-lg border border-navy-100 px-3 py-2.5 text-sm text-navy-950 outline-none focus:border-navy-700 focus:ring-2 focus:ring-navy-700/20" /></div>
          <div><label htmlFor="password" className="block text-sm font-medium text-navy-950">Password</label><input id="password" name="password" type="password" required minLength={12} maxLength={128} autoComplete="new-password" className="mt-1.5 w-full rounded-lg border border-navy-100 px-3 py-2.5 text-sm text-navy-950 outline-none focus:border-navy-700 focus:ring-2 focus:ring-navy-700/20" /><p className="mt-1 text-xs text-navy-700/60">Use at least 12 characters.</p></div>
          <label className="flex items-start gap-3 rounded-xl border border-navy-100 p-3 text-sm text-navy-700/85">
            <input type="checkbox" checked={termsAccepted} onChange={(event) => setTermsAccepted(event.target.checked)} className="mt-1 h-4 w-4 rounded border-navy-300" />
            <span>I have read and agree to the <button type="button" onClick={() => setTermsOpen(true)} className="font-semibold underline underline-offset-2">Terms &amp; Conditions</button>.</span>
          </label>
          <div><p className="mb-2 text-sm font-medium text-navy-950">Security verification</p><Turnstile action="signup" onVerify={setCaptchaToken} resetKey={captchaResetKey} /></div>
          {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
          <button type="submit" disabled={pending || !termsAccepted || !captchaToken} className="w-full rounded-lg bg-navy-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60">{pending ? "Creating account..." : "Create Account"}</button>
        </form>
      )}
      <p className="mt-6 text-center text-sm text-navy-700/70">Already have an account? <Link href="/login" className="font-semibold text-navy-950 underline underline-offset-4">Sign in</Link></p>
      {termsOpen ? <div className="fixed inset-0 z-[110] flex items-center justify-center bg-navy-950/70 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label="Terms and Conditions"><div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"><div className="flex items-center justify-between border-b border-navy-100 px-4 py-3"><h2 className="font-semibold text-navy-950">Terms &amp; Conditions</h2><button type="button" onClick={() => setTermsOpen(false)} className="rounded-lg px-3 py-2 text-sm font-semibold text-navy-700 hover:bg-mist-50">Close</button></div><iframe src="/terms" title="Chiptrakk Ads Terms and Conditions" className="min-h-[60vh] w-full flex-1 border-0" /></div></div> : null}
    </div>
  );
}
