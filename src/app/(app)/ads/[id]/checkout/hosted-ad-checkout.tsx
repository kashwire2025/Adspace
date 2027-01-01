"use client";

import { useState } from "react";

type Quote = { authorization_url: string; reference: string; amount: number; currency: string; package_cost: number; gateway_fee: number };

export function HostedAdCheckout({ id, priceCents, tier, durationDays }: { id: string; priceCents: number; tier: string | null; durationDays: number }) {
  const [busy,setBusy]=useState(false); const [error,setError]=useState(""); const [quote,setQuote]=useState<Quote|null>(null);
  async function prepare() {
    setBusy(true); setError("");
    try {
      const response=await fetch(`/api/hosted-ads/${id}/pay`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({method:"card",idempotency_key:crypto.randomUUID()})});
      const contentType=response.headers.get("content-type") ?? "";
      const data=contentType.includes("application/json") ? await response.json().catch(() => null) as (Partial<Quote> & {error?:string}) | null : null;
      if(!response.ok || !data || typeof data.authorization_url!=="string" || typeof data.amount!=="number" || typeof data.package_cost!=="number" || typeof data.gateway_fee!=="number") throw new Error(data?.error ?? `Payment could not be started (HTTP ${response.status}). Please retry or contact support.`);
      setQuote(data as Quote);
    } catch(e) { setError(e instanceof Error ? e.message : "Payment failed."); }
    finally {setBusy(false);}
  }
  return <div className="space-y-4 rounded-2xl border border-navy-100 bg-white p-5">
    <div className="flex justify-between text-sm"><span className="text-navy-700/70">Hosted ad package</span><strong>${(priceCents/100).toFixed(2)} USD</strong></div><p className="text-xs text-navy-700/60">{tier ? `${tier[0].toUpperCase()+tier.slice(1)} · ${durationDays} days` : `Existing order · ${durationDays} days · legacy package price`}</p>
    {quote && <div className="space-y-2 border-t border-navy-100 pt-3 text-sm"><div className="flex justify-between"><span className="text-navy-700/70">Package cost</span><span>${(quote.package_cost/100).toFixed(2)} USD</span></div><div className="flex justify-between"><span className="text-navy-700/70">Paystack gateway fee</span><span>${(quote.gateway_fee/100).toFixed(2)} USD</span></div><div className="flex justify-between border-t border-navy-100 pt-2 font-semibold"><span>Total payment</span><span>${(quote.amount/100).toFixed(2)} USD</span></div></div>}
    <p className="text-xs text-navy-700/60">Paystack securely processes the card payment. Your ad will not be published until the transaction is verified and screening has passed.</p>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {quote ? <button onClick={()=>window.location.assign(quote.authorization_url)} className="rounded-xl bg-navy-950 px-5 py-3 text-sm font-semibold text-white">Continue to Paystack</button> : <button onClick={prepare} disabled={busy} className="rounded-xl bg-navy-950 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy?"Calculating checkout…":"Calculate fees and continue"}</button>}
  </div>;
}
