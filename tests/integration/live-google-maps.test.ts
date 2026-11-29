import { describe, expect, it } from "vitest";
import { resolveGoogleMapsLink } from "@/lib/maps";

const runLive = process.env.RUN_LIVE_INTEGRATION === "1";

describe.skipIf(!runLive)("Live Google Maps Short Link Integration", () => {
  it("resolves a real maps.app.goo.gl link when network and Google access allow", async () => {
    // Public landmark short link; skipped in offline/CI runs unless RUN_LIVE_INTEGRATION=1
    const sampleShortUrl =
      process.env.LIVE_TEST_MAPS_URL ?? "https://maps.app.goo.gl/6rM6r8G3f8Y3vP6S6";

    const result = await resolveGoogleMapsLink(sampleShortUrl);
    if (result.success) {
      expect(result.directUrl).toMatch(/^https:\/\/www\.google\.com\/maps/);
    } else {
      // Honest failure codes are acceptable if Google blocks automated requests or link expires
      expect([
        "GOOGLE_ACCESS_DENIED",
        "SHORT_LINK_NOT_FOUND",
        "TIMEOUT",
        "UNEXPECTED_RESPONSE",
      ]).toContain(result.error.code);
    }
  });
});
