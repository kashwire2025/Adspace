"use client";

import { useState } from "react";

export function ShareToggle({
  orderId,
  initialEnabled,
  initialSlug,
}: {
  orderId: string;
  initialEnabled: boolean;
  initialSlug: string | null;
}) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [slug, setSlug] = useState(initialSlug ?? "");
  const [copied, setCopied] = useState(false);

  async function toggle() {
    const next = !enabled;
    const res = await fetch(`/api/orders/${orderId}/share`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ is_public_share_enabled: next, public_slug: slug || undefined }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      setEnabled(json.is_public_share_enabled);
      setSlug(json.public_slug);
    }
  }

  async function copy() {
    const url = `${window.location.origin}/share/${slug}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="rounded-2xl border border-navy-100 bg-white p-5 space-y-3">
      <h2 className="text-base font-semibold text-navy-950">Public sharing</h2>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={toggle}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${enabled ? "bg-emerald-500" : "bg-navy-200"}`}
          role="switch"
          aria-checked={enabled}
        >
          <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${enabled ? "translate-x-5" : "translate-x-0.5"}`} />
        </button>
        <span className="text-sm text-navy-700/80">
          {enabled ? "Sharing enabled" : "Sharing disabled"}
        </span>
      </div>
      {enabled && slug ? (
        <div className="flex items-center gap-2">
          <code className="flex-1 truncate rounded-lg bg-mist-50 px-3 py-2 text-xs text-navy-950">
            /share/{slug}
          </code>
          <button
            type="button"
            onClick={copy}
            className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-xs font-medium text-navy-950 transition hover:bg-mist-50"
          >
            {copied ? "Copied" : "Copy link"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
