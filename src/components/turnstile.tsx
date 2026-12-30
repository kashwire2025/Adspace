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

export function Turnstile({ action, onVerify }: {
  action: "signup" | "campaign_publish" | "hosted_ad_publish" | "contact";
  onVerify: (token: string | null) => void;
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
      const sitekey = document.querySelector<HTMLMetaElement>('meta[name="turnstile-site-key"]')?.content;
      if (!sitekey) {
        callbackRef.current(null);
        return;
      }
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey,
        action,
        theme: "light",
        callback: (token) => callbackRef.current(token),
        "expired-callback": () => callbackRef.current(null),
        "error-callback": () => callbackRef.current(null),
      });
    };

    if (!script) {
      script = document.createElement("script");
      script.id = SCRIPT_ID;
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    script.addEventListener("load", render);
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

  return <div ref={containerRef} aria-label="Security verification" className="min-h-[65px]" />;
}
