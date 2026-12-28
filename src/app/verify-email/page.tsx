"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

export default function VerifyEmailPage() {
  const params = useSearchParams();
  const token = params.get("token");
  const [status, setStatus] = useState("Checking verification link...");
  const [valid, setValid] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    if (!token) {
      setStatus("Missing verification token.");
      return;
    }

    // GET is deliberately read-only so automated email scanners cannot consume
    // the one-time token before the account owner opens the link.
    fetch(`/api/auth/verify-email?token=${encodeURIComponent(token)}`, {
      method: "GET",
      cache: "no-store",
      referrerPolicy: "no-referrer",
    })
      .then(async (response) => {
        if (cancelled) return;
        if (response.ok) {
          setValid(true);
          setStatus("Confirm below to verify your email address.");
        } else {
          const result = await response.json().catch(() => ({}));
          setStatus(result.error ?? "This verification link is invalid or expired.");
        }
      })
      .catch(() => {
        if (!cancelled) setStatus("Network error. Please try again.");
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  async function verifyEmail() {
    if (!token || submitting) return;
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
      const result = await response.json().catch(() => ({}));
      if (response.ok) {
        setValid(false);
        setStatus("Email verified! You can now sign in.");
      } else {
        setStatus(result.error ?? "Verification failed.");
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
      {valid && (
        <button
          type="button"
          onClick={verifyEmail}
          disabled={submitting}
          className="w-full rounded-xl bg-navy-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Verifying..." : "Verify email address"}
        </button>
      )}
    </div>
  );
}
