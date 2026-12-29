"use client";

import { useEffect, useState } from "react";

type Preferences = { essential: true; analytics: boolean; marketing: boolean; savedAt: string };
const STORAGE_KEY = "adspace-cookie-consent-v1";

function persist(preferences: Preferences) {
  const value = JSON.stringify(preferences);
  localStorage.setItem(STORAGE_KEY, value);
  document.cookie = `adspace_cookie_consent=${encodeURIComponent(value)}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
}

export function CookieConsent() {
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [visible, setVisible] = useState(false);
  const [settings, setSettings] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Preferences;
        if (parsed.essential === true && typeof parsed.analytics === "boolean" && typeof parsed.marketing === "boolean") {
          setPreferences(parsed);
          setAnalytics(parsed.analytics);
          setMarketing(parsed.marketing);
          return;
        }
      }
    } catch { /* Show the consent prompt if stored preferences are invalid. */ }
    setVisible(true);
    const open = () => { setVisible(true); setSettings(true); };
    window.addEventListener("adspace:open-cookie-settings", open);
    return () => window.removeEventListener("adspace:open-cookie-settings", open);
  }, []);

  function save(nextAnalytics: boolean, nextMarketing: boolean) {
    const next: Preferences = { essential: true, analytics: nextAnalytics, marketing: nextMarketing, savedAt: new Date().toISOString() };
    persist(next);
    setPreferences(next);
    setVisible(false);
    setSettings(false);
  }

  if (!visible && preferences) return null;
  return (
    <aside className="fixed inset-x-3 bottom-3 z-[100] mx-auto max-w-3xl rounded-2xl border border-navy-200 bg-white p-5 shadow-2xl sm:inset-x-6" role="dialog" aria-label="Cookie preferences" aria-modal="false">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-navy-950">Your cookie choices</h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-navy-700/80">
            Adspace uses essential cookies for security and core site functions. Optional analytics and marketing cookies stay off unless you choose to allow them. See our <a className="underline" href="/cookies">Cookie Policy</a>.
          </p>
        </div>
        <button type="button" onClick={() => setVisible(false)} className="text-sm text-navy-700 underline">Close</button>
      </div>
      {settings ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg bg-mist-50 p-3 text-sm"><strong>Essential</strong><p className="mt-1 text-navy-700/70">Always active for security and site operation.</p><span className="mt-2 inline-block text-xs font-semibold">Always on</span></div>
          <label className="flex items-start gap-2 rounded-lg bg-mist-50 p-3 text-sm"><input type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} className="mt-1" /><span><strong>Analytics</strong><span className="mt-1 block text-navy-700/70">Helps us understand site usage.</span></span></label>
          <label className="flex items-start gap-2 rounded-lg bg-mist-50 p-3 text-sm"><input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} className="mt-1" /><span><strong>Marketing</strong><span className="mt-1 block text-navy-700/70">Allows relevant campaign measurement.</span></span></label>
        </div>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => save(false, false)} className="rounded-lg border border-navy-200 px-4 py-2 text-sm font-semibold text-navy-950">Reject optional</button>
        <button type="button" onClick={() => setSettings((value) => !value)} className="rounded-lg border border-navy-200 px-4 py-2 text-sm font-semibold text-navy-950">{settings ? "Hide settings" : "Cookie settings"}</button>
        {settings ? <button type="button" onClick={() => save(analytics, marketing)} className="rounded-lg bg-navy-950 px-4 py-2 text-sm font-semibold text-white">Save choices</button> : <button type="button" onClick={() => save(true, true)} className="rounded-lg bg-navy-950 px-4 py-2 text-sm font-semibold text-white">Accept all</button>}
      </div>
    </aside>
  );
}
