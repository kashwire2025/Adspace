"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { getCountryLabel, ISO_3166_ALPHA2_CODES } from "@/lib/countries";

export function CountrySetup() {
  const router = useRouter();
  const [country, setCountry] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/country", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ country }),
        cache: "no-store",
      });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error || "Could not save your country.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your country.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-navy-100 bg-white p-5 space-y-3">
      <h2 className="text-lg font-semibold text-navy-950">Confirm your registered country</h2>
      <p className="text-sm text-navy-700/70">Your country determines the checkout currency and available local payment methods. Enter your country of residence. This can only be set once from this screen.</p>
      <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row">
        <select value={country} onChange={(event) => setCountry(event.target.value)} required autoComplete="country" className="min-w-0 flex-1 rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm"><option value="" disabled>Select your country</option>{ISO_3166_ALPHA2_CODES.map((code) => <option key={code} value={code}>{getCountryLabel(code)}</option>)}</select>
        <button type="submit" disabled={busy || !country} className="rounded-xl bg-navy-950 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{busy ? "Saving…" : "Save country"}</button>
      </form>
      {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
    </section>
  );
}
