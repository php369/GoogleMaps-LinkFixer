import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

describe("Sitemap and Robots SEO configuration", () => {
  it("includes only the 9 intended canonical indexable pages with consistent origin", () => {
    const entries = sitemap();
    const urls = entries.map((e) => e.url);

    expect(urls).toEqual([
      "https://google-maps-link-fixer.vercel.app/",
      "https://google-maps-link-fixer.vercel.app/bulk",
      "https://google-maps-link-fixer.vercel.app/apple-maps-to-google-maps",
      "https://google-maps-link-fixer.vercel.app/how-to-fix-google-maps-links",
      "https://google-maps-link-fixer.vercel.app/why-google-maps-links-are-not-opening",
      "https://google-maps-link-fixer.vercel.app/how-to-share-direct-google-maps-links",
      "https://google-maps-link-fixer.vercel.app/about",
      "https://google-maps-link-fixer.vercel.app/privacy",
      "https://google-maps-link-fixer.vercel.app/terms",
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
      "https://google-maps-link-fixer.vercel.app/sitemap.xml"
    );
    expect(config.host).toBe("https://google-maps-link-fixer.vercel.app");
    expect(config.rules).toEqual([
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/"],
      },
    ]);
  });
});
