import type { MetadataRoute } from "next";

const siteUrl = "https://chiptrakk.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const publicRoutes = [
    "",
    "/ads",
    "/advertise",
    "/advertising-policy",
    "/contact",
    "/cookies",
    "/terms",
  ];

  return publicRoutes.map((route) => ({
    url: `${siteUrl}${route}`,
    changeFrequency: route === "" || route === "/ads" || route === "/advertise" ? ("daily" as const) : ("monthly" as const),
    priority: route === "" ? 1 : route === "/ads" || route === "/advertise" ? 0.9 : 0.5,
  }));
}
