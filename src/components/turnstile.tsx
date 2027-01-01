"use client";

import { useEffect, useRef } from "react";

type TurnstileWidget = {
  render: (container: HTMLElement, options: {
    sitekey: string;
    action: string;
    theme?: "light" | "dark" | "auto";
    callback: (token: string) => void;
    "expired-callback"?: () => void;
    "error-callback"?: () => void;
  }) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window { turnstile?: TurnstileWidget }
}

const SCRIPT_ID = "cloudflare-turnstile-script";
const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export function Turnstile({ action, onVerify, resetKey = 0 }: {
  action: "signup" | "campaign_publish" | "hosted_ad_publish" | "contact";
  onVerify: (token: string | null) => void;
  resetKey?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const callbackRef = useRef(onVerify);
  callbackRef.current = onVerify;

  useEffect(() => {
    let disposed = false;
    let script = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;

    const render = () => {
      if (disposed || !containerRef.current || !window.turnstile || widgetIdRef.current) return;
      const sitekey = document.querySelector<HTMLMetaElement>('meta[name="turnstile-site-key"]')?.content?.trim();
      if (!sitekey) {
        callbackRef.current(null);
        return;
      }
      try {
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey,
          action,
          theme: "light",
          callback: (token) => callbackRef.current(token),
          "expired-callback": () => callbackRef.current(null),
          "error-callback": () => callbackRef.current(null),
        });
      } catch {
        callbackRef.current(null);
      }
    };

    if (!script) {
      script = document.createElement("script");
      script.id = SCRIPT_ID;
      script.src = SCRIPT_URL;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    script.addEventListener("load", render);
    script.addEventListener("error", () => callbackRef.current(null), { once: true });
    if (window.turnstile) render();

    return () => {
      disposed = true;
      script?.removeEventListener("load", render);
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [action]);

  useEffect(() => {
    if (resetKey === 0 || !widgetIdRef.current || !window.turnstile) return;
    callbackRef.current(null);
    window.turnstile.reset(widgetIdRef.current);
  }, [resetKey]);

  return <div ref={containerRef} aria-label="Security verification" className="min-h-[65px]" />;
}
