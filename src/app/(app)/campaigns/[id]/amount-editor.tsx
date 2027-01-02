"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { calculatePricing } from "@/lib/pricing";
import { formatCents } from "@/lib/utils";

export function CampaignAmountEditor({ orderId, initialSpendCents }: { orderId: string; initialSpendCents: number }) {
  const router = useRouter();
  const [spend, setSpend] = useState((initialSpendCents / 100).toFixed(2));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cents = Math.round(Number(spend) * 100);
  let quote: ReturnType<typeof calculatePricing> | null = null;
  try { if (Number.isFinite(cents)) quote = calculatePricing(cents); } catch { quote = null; }
  async function save() {
    if (!quote || busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ad_spend_cents: cents }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not update campaign amount.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update campaign amount.");
    } finally { setBusy(false); }
  }
  return <section className="rounded-2xl border border-navy-100 bg-white p-5 space-y-3">
    <h2 className="font-semibold text-navy-950">Adjust campaign budget</h2>
    <p className="text-xs text-navy-700/65">Keep the current amount or change your advertising budget before retrying payment. Chiptrakk's service fee is recalculated automatically; the ad platform bills your advertising budget separately.</p>
    <label className="block text-sm font-medium text-navy-900">Advertising budget (USD)<input value={spend} onChange={(event) => setSpend(event.target.value)} type="number" min="50" max="10000000" step="0.01" className="mt-1 w-full rounded-xl border border-navy-200 px-3 py-2.5" /></label>
    {quote ? <div className="rounded-xl bg-mist-50 p-3 text-sm"><p>Advertising budget: {formatCents(cents, "USD")}</p><p>Chiptrakk service fee: {formatCents(quote.platformFeeCents, "USD")}</p><p className="mt-1 font-semibold">Estimated checkout before Paystack fee: {formatCents(quote.totalChargedCents, "USD")}</p></div> : <p className="text-xs text-red-700">Enter a valid amount of at least US$50.</p>}
    {error ? <p role="alert" className="text-xs text-red-700">{error}</p> : null}
    <button type="button" disabled={!quote || busy} onClick={save} className="rounded-xl bg-navy-950 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Saving…" : "Save campaign amount"}</button>
  </section>;
}
