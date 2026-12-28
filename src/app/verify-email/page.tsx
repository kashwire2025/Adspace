"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

export default function VerifyEmailPage() {
  const params = useSearchParams();
  const token = params.get("token");
  const [status, setStatus] = useState("Verifying...");

  useEffect(() => {
    if (!token) {
      setStatus("Missing token");
      return;
    }
    fetch(`/api/auth/verify-email?token=${encodeURIComponent(token)}`)
      .then(async (r) => {
        if (r.ok) setStatus("Email verified! You can now sign in.");
        else setStatus((await r.json()).error ?? "Verification failed");
      })
      .catch(() => setStatus("Network error"));
  }, [token]);

  return (
    <div className="mx-auto w-full max-w-md space-y-4 rounded-2xl border border-navy-100 bg-white p-6 text-center">
      <h1 className="text-xl font-semibold text-navy-950">Email verification</h1>
      <p className="text-sm text-navy-700/70">{status}</p>
    </div>
  );
}
