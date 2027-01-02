"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HOSTED_AD_CATEGORIES, calculateHostedAdPrice, type HostedAdTier } from "@/lib/hosted-ads/pricing";

export function HostedAdAmountEditor({ id, tier, initialDuration, initialCategories }: {
  id: string;
  tier: string | null;
  initialDuration: number;
  initialCategories: string[];
}) {
  const router = useRouter();
  const [duration, setDuration] = useState(initialDuration);
  const [categories, setCategories] = useState(initialCategories);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  if (tier !== "standard" && tier !== "premium") return null;
  const quote = Number.isInteger(duration) && duration >= 1 && duration <= 365 && categories.length ? calculateHostedAdPrice(tier as HostedAdTier, duration, categories.length) : null;
  function toggle(id: string) {
    setCategories((current) => current.includes(id) ? current.filter((value) => value !== id) : current.length < 5 ? [...current, id] : current);
  }
  async function save() {
    if (!quote || busy) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/hosted-ads/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ duration_days: duration, categories }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not update campaign amount.");
      setMessage("Campaign amount updated. Your next checkout will use the revised amount and fee calculation.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update campaign amount.");
    } finally { setBusy(false); }
  }
  return <section className="mt-5 rounded-2xl border border-navy-100 bg-mist-50 p-4">
    <h2 className="font-semibold text-navy-950">Adjust campaign amount</h2>
    <p className="mt-1 text-xs text-navy-700/65">You can keep the current amount or change duration/categories before retrying payment. A new gateway fee is calculated at checkout.</p>
    <label className="mt-3 block text-sm text-navy-800">Duration in days<input type="number" min={1} max={365} step={1} value={duration} onChange={(event) => setDuration(Number(event.target.value))} className="mt-1 w-full rounded-lg border border-navy-200 bg-white px-3 py-2" /></label>
    <p className="mt-3 text-xs font-semibold text-navy-800">Categories (up to 5)</p>
    <div className="mt-2 flex flex-wrap gap-2">{HOSTED_AD_CATEGORIES.map((category) => <label key={category.id} className={`rounded-full border px-2.5 py-1.5 text-xs ${category.color} ${categories.includes(category.id) ? "ring-2 ring-current" : "opacity-75"}`}><input type="checkbox" className="mr-1.5" checked={categories.includes(category.id)} disabled={!categories.includes(category.id) && categories.length >= 5} onChange={() => toggle(category.id)} />{category.label}</label>)}</div>
    {quote ? <p className="mt-3 text-lg font-semibold text-navy-950">New package amount: US$${(quote.totalPriceCents / 100).toFixed(2)}</p> : <p className="mt-3 text-xs text-red-700">Choose a valid duration and at least one category.</p>}
    {message ? <p role="status" className="mt-2 text-xs text-navy-700">{message}</p> : null}
    <button type="button" disabled={!quote || busy} onClick={save} className="mt-3 rounded-lg bg-navy-950 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{busy ? "Saving…" : "Save campaign amount"}</button>
  </section>;
}
