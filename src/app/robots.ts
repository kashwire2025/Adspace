import type { MetadataRoute } from "next";

const siteUrl = "https://chiptrakk.com";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/admin/",
          "/dashboard/",
          "/orders/",
          "/campaigns/",
          "/login",
          "/register",
          "/verify-email",
          "/owner-login",
          "/ads/new",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
