import type { Metadata } from "next";

export const metadata: Metadata = { robots: { index: false, follow: false, noarchive: true } };

"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

export default function VerifyEmailPage() {
  const params = useSearchParams();
  const tokenFromUrl = params.get("token");
  const [verificationToken, setVerificationToken] = useState<string | null>(null);
  const token = verificationToken ?? tokenFromUrl;
  const [status, setStatus] = useState("Confirm your email address to finish setting up your account.");
  const [submitting, setSubmitting] = useState(false);
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    if (tokenFromUrl) {
      // Keep the token in component state before removing it from the URL.
      // Next.js synchronizes native history changes with useSearchParams, so
      // retaining local state prevents the token disappearing on rerender.
      setVerificationToken(tokenFromUrl);
      window.history.replaceState(null, "", "/verify-email");
    }
  }, [tokenFromUrl]);

  async function verifyEmail() {
    if (!token || submitting || complete) return;
    setSubmitting(true);
    setStatus("Verifying...");
    try {
      const response = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
        cache: "no-store",
        referrerPolicy: "no-referrer",
      });
      const raw: unknown = await response.json().catch(() => ({}));
      const result =
        raw && typeof raw === "object"
          ? (raw as { error?: string })
          : {};
      if (response.ok) {
        setComplete(true);
        setStatus("Email verified! You can now sign in.");
      } else {
        setStatus(result.error ?? "Verification failed. The link may be expired or already used.");
      }
    } catch {
      setStatus("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-4 rounded-2xl border border-navy-100 bg-white p-6 text-center">
      <h1 className="text-xl font-semibold text-navy-950">Email verification</h1>
      <p className="text-sm text-navy-700/70" aria-live="polite">{status}</p>
      {!token ? (
        <p className="text-sm text-red-700">Missing verification token. Open the full link from your email.</p>
      ) : !complete ? (
        <button
          type="button"
          onClick={verifyEmail}
          disabled={submitting}
          className="w-full rounded-xl bg-navy-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Verifying..." : "Verify email address"}
        </button>
      ) : null}
    </div>
  );
}
