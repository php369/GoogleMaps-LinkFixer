import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes: Array<{
    path: string;
    lastModified: string;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority: number;
  }> = [
    {
      path: "/",
      lastModified: "2027-01-01",
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      path: "/bulk",
      lastModified: "2027-01-01",
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      path: "/apple-maps-to-google-maps",
      lastModified: "2027-01-01",
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      path: "/how-to-fix-google-maps-links",
      lastModified: "2026-12-01",
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      path: "/why-google-maps-links-are-not-opening",
      lastModified: "2026-12-01",
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      path: "/how-to-share-direct-google-maps-links",
      lastModified: "2026-12-01",
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      path: "/about",
      lastModified: "2026-12-01",
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      path: "/privacy",
      lastModified: "2026-11-29",
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      path: "/terms",
      lastModified: "2026-11-28",
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];

  return routes.map((route) => ({
    url: absoluteUrl(route.path),
    lastModified: new Date(route.lastModified),
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
