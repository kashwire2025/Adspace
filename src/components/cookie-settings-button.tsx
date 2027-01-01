"use client";

export function CookieSettingsButton() {
  return <button type="button" onClick={() => window.dispatchEvent(new Event("adspace:open-cookie-settings"))} className="hover:text-navy-950">Cookie settings</button>;
}
