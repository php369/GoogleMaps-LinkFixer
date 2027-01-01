import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

describe("Sitemap and Robots SEO configuration", () => {
  it("includes only the 9 intended canonical indexable pages with consistent origin", () => {
    const entries = sitemap();
    const urls = entries.map((e) => e.url);

    expect(urls).toEqual([
      "https://usemapfix.com/",
      "https://usemapfix.com/bulk",
      "https://usemapfix.com/apple-maps-to-google-maps",
      "https://usemapfix.com/how-to-fix-google-maps-links",
      "https://usemapfix.com/why-google-maps-links-are-not-opening",
      "https://usemapfix.com/how-to-share-direct-google-maps-links",
      "https://usemapfix.com/about",
      "https://usemapfix.com/privacy",
      "https://usemapfix.com/terms",
    ]);

    // Ensure static lastModified dates are deterministic (not regenerated per call)
    const secondRun = sitemap();
    expect(entries.map((e) => String(e.lastModified))).toEqual(
      secondRun.map((e) => String(e.lastModified))
    );
  });

  it("allows crawling public content while referencing canonical sitemap", () => {
    const config = robots();
    expect(config.sitemap).toBe(
      "https://usemapfix.com/sitemap.xml"
    );
    expect(config.host).toBe("https://usemapfix.com");
    expect(config.rules).toEqual([
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/"],
      },
    ]);
  });
});
