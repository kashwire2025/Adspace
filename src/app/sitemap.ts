import type { MetadataRoute } from "next";

const siteUrl = "https://chiptrakk.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const publicRoutes = [
    "",
    "/ads",
    "/advertising-policy",
    "/contact",
    "/cookies",
    "/terms",
  ];

  return publicRoutes.map((route) => ({
    url: `${siteUrl}${route}`,
    changeFrequency: route === "" || route === "/ads" ? "daily" : "monthly",
    priority: route === "" ? 1 : route === "/ads" ? 0.9 : 0.5,
  }));
}
