"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function HidePaymentAttempt({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function hide() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/hosted-ads/payment-attempts/${id}/hide`, { method: "POST" });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not hide this failed attempt.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not hide this failed attempt.");
      setBusy(false);
    }
  }
  return <div className="mt-2"><button type="button" disabled={busy} onClick={hide} className="text-xs font-medium text-navy-700 underline disabled:opacity-50">{busy ? "Hiding…" : "Hide failed attempt from my history"}</button>{error ? <p role="alert" className="mt-1 text-xs text-red-700">{error}</p> : null}</div>;
}
