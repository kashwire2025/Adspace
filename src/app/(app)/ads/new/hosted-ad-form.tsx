"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Turnstile } from "@/components/turnstile";
import { HOSTED_AD_CATEGORIES, calculateHostedAdPrice } from "@/lib/hosted-ads/pricing";

export function HostedAdForm() {
  const router = useRouter();
  const [duration, setDuration] = useState<14 | 30>(14);
  const [categories, setCategories] = useState<string[]>([]);
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const quote = categories.length ? calculateHostedAdPrice(duration, categories.length) : null;

  function toggle(id: string) {
    setCategories((old) => old.includes(id) ? old.filter((x) => x !== id) : old.length < 5 ? [...old, id] : old);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (categories.length < 1 || !token) { setError("Choose at least one category and complete security verification."); return; }
    setBusy(true); setError("");
    const data = new FormData(event.currentTarget);
    try {
      const payload = new FormData(event.currentTarget);
      payload.delete("categories");
      for (const category of categories) payload.append("categories", category);
      payload.set("duration_days", String(duration));
      payload.set("terms_accepted", data.get("terms") === "on" ? "true" : "false");
      payload.set("turnstileToken", token);
      const response = await fetch("/api/hosted-ads", {
        method: "POST",
        body: payload,
      });
      const result = await response.json() as {id?:string;error?:string};
      if (!response.ok || typeof result.id !== "string") throw new Error(result.error ?? "Could not create your ad.");
      router.push(`/ads/${result.id}/checkout`);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not submit your ad."); setBusy(false); }
  }

  return <form onSubmit={submit} className="space-y-5">
    <Field label="Ad title"><input name="title" required minLength={5} maxLength={90} className={input} placeholder="A clear headline for your ad" /></Field>
    <Field label="Ad description"><textarea name="description" required minLength={20} maxLength={1200} rows={5} className={input} placeholder="Describe the product or service accurately." /></Field>
    <Field label="Destination URL"><input name="destination_url" type="url" required className={input} placeholder="https://example.com" /></Field>
    <Field label="Ad creative image"><input name="creative_file" type="file" accept="image/jpeg,image/png,image/webp" required className={input} /><span className="block text-xs text-navy-700/60">JPG, PNG or WebP · maximum 8 MB. Images are securely hosted and optimized by Chiptrakk.</span></Field>
    <section><h2 className="text-sm font-semibold text-navy-950">Categories <span className="font-normal text-navy-700/60">(choose up to 5)</span></h2><div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">{HOSTED_AD_CATEGORIES.map((item) => <label key={item.id} className="flex items-center gap-2 rounded-xl border border-navy-100 bg-white px-3 py-2.5 text-sm"><input type="checkbox" checked={categories.includes(item.id)} onChange={() => toggle(item.id)} disabled={!categories.includes(item.id) && categories.length >= 5} />{item.label}</label>)}</div></section>
    <section><h2 className="text-sm font-semibold text-navy-950">Duration</h2><div className="mt-2 grid grid-cols-2 gap-3">{([14,30] as const).map((days) => <button key={days} type="button" onClick={() => setDuration(days)} className={`rounded-xl border p-4 text-left ${duration===days ? "border-navy-950 bg-mist-50" : "border-navy-100 bg-white"}`}><span className="block font-semibold text-navy-950">{days} days</span><span className="text-sm text-navy-700/70">{days===14 ? "US$50 base" : "US$100 base"}</span></button>)}</div></section>
    {quote && <div className="rounded-2xl border border-navy-100 bg-white p-4"><p className="text-sm text-navy-700/70">Package price · {categories.length} {categories.length===1 ? "category" : "categories"}</p><p className="mt-1 text-2xl font-semibold text-navy-950">${(quote.totalPriceCents/100).toFixed(2)} USD</p><p className="mt-1 text-xs text-navy-700/60">Gateway fees, if applicable, are shown separately at checkout.</p></div>}
    <label className="flex items-start gap-2 text-sm text-navy-700/80"><input name="terms" type="checkbox" required className="mt-1" /><span>I agree to the advertising policy and <a href="/advertising-policy" className="underline">Advertising Policy</a>. I confirm that the ad and destination are lawful and not misleading.</span></label>
    <div><p className="mb-2 text-sm font-medium text-navy-950">Security verification</p><Turnstile action="hosted_ad_publish" onVerify={setToken} /></div>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <button disabled={busy || !quote || !token} className="rounded-xl bg-navy-950 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Submitting…" : "Continue to payment"}</button>
  </form>;
}

const input = "w-full rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm";
function Field({label,children}:{label:string;children:React.ReactNode}) { return <label className="block space-y-1.5"><span className="text-sm font-medium text-navy-950">{label}</span>{children}</label>; }
