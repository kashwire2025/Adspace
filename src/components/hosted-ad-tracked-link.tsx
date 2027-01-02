"use client";

import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

export function HostedAdTrackedLink({ adId, href, children, className, trackImpression = true }: {
  adId: string;
  href: string;
  children: ReactNode;
  className?: string;
  trackImpression?: boolean;
}) {
  const anchorRef = useRef<HTMLAnchorElement>(null);
  const recordedRef = useRef(false);

  useEffect(() => {
    const element = anchorRef.current;
    if (!trackImpression || !element || recordedRef.current) return;
    const observer = new IntersectionObserver((entries) => {
      if (recordedRef.current || !entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.5)) return;
      recordedRef.current = true;
      void fetch(`/api/hosted-ads/${adId}/event`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ event: "impression", referrer_host: safeReferrerHost() }),
        keepalive: true,
      }).catch(() => undefined);
      observer.disconnect();
    }, { threshold: 0.5 });
    observer.observe(element);
    return () => observer.disconnect();
  }, [adId, trackImpression]);

  function trackClick() {
    void fetch(`/api/hosted-ads/${adId}/event`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ event: "click", referrer_host: safeReferrerHost() }),
      keepalive: true,
    }).catch(() => undefined);
  }

  return <a ref={anchorRef} href={href} target="_blank" rel="noopener noreferrer sponsored" className={className} onClick={trackClick}>{children}</a>;
}

function safeReferrerHost(): string | null {
  try { return document.referrer ? new URL(document.referrer).hostname.slice(0, 255) : null; }
  catch { return null; }
}
