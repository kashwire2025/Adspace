"use client";

import { useState } from "react";

export function HostedAdCheckout({ id, priceCents }: { id: string; priceCents: number }) {
  const [busy,setBusy]=useState(false); const [error,setError]=useState("");
  async function pay() {
    setBusy(true); setError("");
    try {
      const response=await fetch(`/api/hosted-ads/${id}/pay`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({method:"card",idempotency_key:crypto.randomUUID()})});
      const data=await response.json();
      if(!response.ok || typeof data.authorization_url!=="string") throw new Error(data.error ?? "Payment could not be started.");
      window.location.assign(data.authorization_url);
    } catch(e) { setError(e instanceof Error ? e.message : "Payment failed."); setBusy(false); }
  }
  return <div className="space-y-4 rounded-2xl border border-navy-100 bg-white p-5"><div className="flex justify-between text-sm"><span className="text-navy-700/70">Hosted ad package</span><strong>${(priceCents/100).toFixed(2)} USD</strong></div><p className="text-xs text-navy-700/60">Any applicable Paystack gateway fee is calculated and displayed separately by Paystack checkout.</p>{error && <p role="alert" className="text-sm text-red-700">{error}</p>}<button onClick={pay} disabled={busy} className="rounded-xl bg-navy-950 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy?"Opening secure checkout…":"Pay securely with Paystack"}</button></div>;
}
