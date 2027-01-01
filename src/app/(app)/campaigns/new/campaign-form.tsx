"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Turnstile } from "@/components/turnstile";
import { calculatePricing } from "@/lib/pricing";
import { formatCents } from "@/lib/utils";

type Platform = { platformKey: string; displayName: string };

export function CampaignForm({ platforms }: { platforms: Platform[] }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [previewSpend, setPreviewSpend] = useState<number | null>(null);
  const [preview, setPreview] = useState<ReturnType<typeof calculatePricing> | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaResetKey, setCaptchaResetKey] = useState(0);

  function handleSpendChange(value: string) {
    const n = Number(value);
    if (!Number.isFinite(n) || !Number.isInteger(n) || n <= 0) {
      setPreview(null); setPreviewError(n ? "Enter a whole number of cents." : null); return;
    }
    try { const p = calculatePricing(n); setPreview(p); setPreviewError(null); setPreviewSpend(n); }
    catch (e) { setPreview(null); setPreviewError(e instanceof Error ? e.message : "Invalid spend"); }
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    if (!termsAccepted) { setError("You must accept the Terms & Conditions before publishing."); return; }
    if (!captchaToken) { setError("Complete the security verification before publishing."); return; }
    setSubmitting(true); setError(null); setFieldErrors({});
    const form = formRef.current!;
    const fd = new FormData(form);
    const locations = String(fd.get("targeting_locations") ?? "").split(",").map((value) => value.trim()).filter(Boolean).slice(0, 30);
    const interests = String(fd.get("targeting_interests") ?? "").split(",").map((value) => value.trim()).filter(Boolean).slice(0, 30);
    const targetingJson: Record<string, unknown> = {};
    if (locations.length) targetingJson.geo = locations;
    const ageMin = String(fd.get("targeting_age_min") ?? "").trim();
    const ageMax = String(fd.get("targeting_age_max") ?? "").trim();
    const minAge = ageMin ? Number(ageMin) : undefined;
    const maxAge = ageMax ? Number(ageMax) : undefined;
    if ((minAge !== undefined && (!Number.isInteger(minAge) || minAge < 13 || minAge > 65)) ||
        (maxAge !== undefined && (!Number.isInteger(maxAge) || maxAge < 13 || maxAge > 65)) ||
        (minAge !== undefined && maxAge !== undefined && minAge > maxAge)) {
      setFieldErrors({ targeting_json: "Enter valid ages from 13 to 65, with the maximum age not below the minimum age." });
      setSubmitting(false); setCaptchaResetKey((key) => key + 1); return;
    }
    if (minAge !== undefined) targetingJson.age_min = minAge;
    if (maxAge !== undefined) targetingJson.age_max = maxAge;
    const gender = String(fd.get("targeting_gender") ?? "all");
    if (gender !== "all") targetingJson.gender = gender;
    if (interests.length) targetingJson.interests = interests;

    const body = {
      platform_key: String(fd.get("platform_key") ?? ""),
      destination_url: String(fd.get("destination_url") ?? "").trim(),
      creative_url: String(fd.get("creative_url") ?? "").trim(),
      targeting_json: targetingJson,
      ad_spend_cents: Number(fd.get("ad_spend_cents")),
      currency: String(fd.get("currency") ?? "USD"),
      terms_accepted: termsAccepted,
      terms_version: "2026-12-v1",
      turnstileToken: captchaToken,
    };

    try {
      const res = await fetch("/api/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const raw: unknown = await res.json().catch(() => ({}));
      const json = raw && typeof raw === "object" ? raw as { issues?: Array<{ path?: unknown; message?: string }>; error?: string; message?: string; id?: string } : {};
      if (!res.ok) {
        if (Array.isArray(json.issues)) {
          const errs: Record<string, string> = {};
          for (const issue of json.issues) {
            const key = Array.isArray(issue.path) ? issue.path.join(".") : String(issue.path);
            if (key && !errs[key]) errs[key] = issue.message ?? "Invalid value";
          }
          setFieldErrors(errs);
        }
        setError(json.message ?? json.error ?? "Order creation failed"); setSubmitting(false); setCaptchaResetKey((key) => key + 1); return;
      }
      if (typeof json.id !== "string") { setError("The server did not return the created campaign ID."); setSubmitting(false); setCaptchaResetKey((key) => key + 1); return; }
      router.push(`/campaigns/${json.id}`);
    } catch { setError("Network error. Please try again."); setSubmitting(false); setCaptchaResetKey((key) => key + 1); }
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Platform" error={fieldErrors.platform_key}><select name="platform_key" required defaultValue="" className="w-full rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm"><option value="" disabled>Select a platform</option>{platforms.map((p) => <option key={p.platformKey} value={p.platformKey}>{p.displayName}</option>)}</select></Field>
        <div className="flex items-end"><input type="hidden" name="currency" value="USD" /><p className="pb-2.5 text-sm text-navy-700/70">Advertising budget currency: USD</p></div>
      </div>
      <Field label="Destination URL" error={fieldErrors.destination_url}><input name="destination_url" type="url" required placeholder="https://example.com/landing" className="w-full rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm" /></Field>
      <Field label="Creative URL" error={fieldErrors.creative_url}><input name="creative_url" type="url" required placeholder="https://example.com/creative.png" className="w-full rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm" /></Field>
      <Field label="Ad spend (cents)" error={fieldErrors.ad_spend_cents}><input name="ad_spend_cents" type="number" inputMode="numeric" min={5000} max={1000000000} step={1} required onChange={(e) => handleSpendChange(e.target.value)} className="w-full rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm" /><p className="mt-1 text-xs text-navy-700/60">Minimum $50.00 (5,000 cents). Final amount verified at checkout.</p></Field>
      {previewError ? <p className="text-sm text-red-600">{previewError}</p> : preview ? <div className="rounded-2xl border border-navy-100 bg-mist-50 p-4 text-sm"><p className="font-semibold text-navy-950">Fee preview</p><ul className="mt-2 space-y-1 text-navy-700/80"><li>Advertising budget (paid to the ad platform separately): {formatCents(previewSpend ?? 0, "USD")}</li><li>Platform fee ({preview.feeType.replace("_", " ")}): {formatCents(preview.platformFeeCents)}</li><li>Chiptrakk FX fee: US$1 only when checkout currency is non-USD</li><li>Paystack fee: calculated at checkout based on payment method</li><li className="font-semibold text-navy-950">Estimated Chiptrakk fees: {formatCents(preview.totalChargedCents, "USD")}</li></ul></div> : null}
      <section className="space-y-3 rounded-2xl border border-navy-100 bg-white p-4 sm:p-5">
        <div><h2 className="text-sm font-semibold text-navy-950">Audience targeting</h2><p className="mt-1 text-xs leading-5 text-navy-700/65">Choose the audience you want to reach. Available targeting options vary by advertising platform; your campaign manager will confirm supported settings.</p></div>
        <Field label="Locations"><input name="targeting_locations" placeholder="e.g. United States, Ghana, London" className="w-full rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm" /><p className="text-xs text-navy-700/60">Separate multiple countries, cities or regions with commas.</p></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Minimum age"><input name="targeting_age_min" type="number" min={13} max={65} placeholder="e.g. 18" className="w-full rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm" /></Field>
          <Field label="Maximum age"><input name="targeting_age_max" type="number" min={13} max={65} placeholder="e.g. 55" className="w-full rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm" /></Field>
        </div>
        <Field label="Gender"><select name="targeting_gender" defaultValue="all" className="w-full rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm"><option value="all">All audiences</option><option value="male">Men</option><option value="female">Women</option></select></Field>
        <Field label="Interests and audience topics"><input name="targeting_interests" placeholder="e.g. sports, fashion, technology" className="w-full rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm" /><p className="text-xs text-navy-700/60">Separate interests with commas. These are campaign preferences, not a guarantee of platform targeting availability.</p></Field>
        {fieldErrors.targeting_json ? <p role="alert" className="text-sm text-red-600">{fieldErrors.targeting_json}</p> : null}
      </section>
      <label className="flex items-start gap-3 rounded-2xl border border-navy-100 bg-white p-4 text-sm text-navy-700/85">
        <input type="checkbox" name="terms_accepted" checked={termsAccepted} onChange={(e) => setTermsAccepted(e.target.checked)} className="mt-1 h-4 w-4 rounded border-navy-300" />
        <span>I have read and agree to the <button type="button" onClick={() => setTermsOpen(true)} className="font-semibold underline underline-offset-2">Terms &amp; Conditions</button>. I understand that Chiptrakk only charges the service fee, my ad budget is billed directly by the selected advertising platform, and Chiptrakk service fees are non-refundable once the campaign goes live.</span>
      </label>
      {!termsAccepted ? <p className="text-xs text-navy-700/60">Acceptance is required before campaign submission.</p> : null}
      <div><p className="mb-2 text-sm font-medium text-navy-950">Security verification</p><Turnstile action="campaign_publish" onVerify={setCaptchaToken} resetKey={captchaResetKey} /></div>
      {error ? <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}
      <button type="submit" disabled={submitting || !termsAccepted || !captchaToken} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-navy-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-navy-900 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto">{submitting ? "Creating…" : "Create campaign"}</button>
      {termsOpen ? <div className="fixed inset-0 z-[110] flex items-center justify-center bg-navy-950/70 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label="Terms and Conditions"><div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"><div className="flex items-center justify-between border-b border-navy-100 px-4 py-3"><h2 className="font-semibold text-navy-950">Terms &amp; Conditions</h2><button type="button" onClick={() => setTermsOpen(false)} className="rounded-lg px-3 py-2 text-sm font-semibold text-navy-700 hover:bg-mist-50">Close</button></div><iframe src="/terms" title="Chiptrakk Ads Terms and Conditions" className="min-h-[60vh] w-full flex-1 border-0" /></div></div> : null}
    </form>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return <label className="block space-y-1.5"><span className="text-sm font-medium text-navy-950">{label}</span>{children}{error ? <p className="text-sm text-red-600">{error}</p> : null}</label>;
}
