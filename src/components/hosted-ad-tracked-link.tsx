"use client";

import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

export function HostedAdTrackedLink({ adId, href, children, className, trackImpression = true }: {
  adId: string;
  href: string;
  children: ReactNode;
  className?: string;
  imageAlt?: string;
  trackImpression?: boolean;
}) {
  useEffect(() => {
    if (!trackImpression) return;
    void fetch(`/api/hosted-ads/${adId}/event`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ event: "impression" }),
      keepalive: true,
    }).catch(() => undefined);
  }, [adId, trackImpression]);

  function trackClick() {
    void fetch(`/api/hosted-ads/${adId}/event`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ event: "click" }),
      keepalive: true,
    }).catch(() => undefined);
  }

  return <a href={href} target="_blank" rel="noopener noreferrer sponsored" className={className} onClick={trackClick} ref={anchorRef}>{children}</a>;
}
