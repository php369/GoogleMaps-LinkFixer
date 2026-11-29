import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  const routes: Array<{
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority: number;
  }> = [
    { path: "/", changeFrequency: "weekly", priority: 1.0 },
    {
      path: "/how-to-fix-google-maps-links",
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      path: "/why-google-maps-links-are-not-opening",
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      path: "/how-to-share-direct-google-maps-links",
      changeFrequency: "monthly",
      priority: 0.8,
    },
    { path: "/about", changeFrequency: "monthly", priority: 0.5 },
    { path: "/privacy", changeFrequency: "yearly", priority: 0.3 },
    { path: "/terms", changeFrequency: "yearly", priority: 0.3 },
  ];

  return routes.map((route) => ({
    url: absoluteUrl(route.path),
    lastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
