import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/fix/route";
import {
  classifySubmittedInput,
  resolveGoogleMapsLink,
  type HttpResponseData,
  type SafeHttpFetcher,
} from "@/lib/maps";

function mockFetcher(
  handler: (url: URL, callIndex: number) => HttpResponseData
): SafeHttpFetcher {
  let count = 0;
  return async (url: URL) => handler(url, count++);
}

describe("Apple Maps URL Classification & Security Isolation", () => {
  it("classifies valid maps.apple.com, beta.maps.apple.com, and maps.apple/p/ URLs", () => {
    expect(
      classifySubmittedInput(
        "https://maps.apple.com/place?coordinate=37.8199,-122.4783&name=Golden+Gate+Bridge"
      ).classification
    ).toBe("VALID_APPLE_MAPS_URL");

    expect(
      classifySubmittedInput(
        "https://beta.maps.apple.com/?ll=37.3346,-122.0090&q=Apple+Park"
      ).classification
    ).toBe("VALID_APPLE_MAPS_URL");

    expect(
      classifySubmittedInput("https://maps.apple/p/AbCdEf123456").classification
    ).toBe("VALID_SHORT_APPLE_MAPS_URL");

    expect(
      classifySubmittedInput("https://maps.apple.com/p/AbCdEf123456").classification
    ).toBe("VALID_SHORT_APPLE_MAPS_URL");
  });

  it("rejects deceptive Apple lookalikes, non-HTTPS, credentials, and bad ports", () => {
    const rejected = [
      "https://maps.apple.com.evil.example/place?coordinate=37.77,-122.41",
      "https://maps-apple.com/place?coordinate=37.77,-122.41",
      "http://maps.apple.com/place?coordinate=37.77,-122.41",
      "https://user:pass@maps.apple.com/place?coordinate=37.77,-122.41",
      "https://maps.apple.com:8443/place?coordinate=37.77,-122.41",
      "https://maps.apple/invalid-route",
      "https://maps.apple.com/unknown/path",
    ];
    for (const url of rejected) {
      const res = classifySubmittedInput(url);
      expect(res.ok).toBe(false);
    }
  });

  it("keeps Google and Apple redirect allowlists strictly isolated", async () => {
    // Google short link redirecting to Apple Maps MUST be rejected
    const googleToApple = await resolveGoogleMapsLink(
      "https://maps.app.goo.gl/crossHost1",
      {
        fetcher: mockFetcher(() => ({
          status: 302,
          headers: {
            location: "https://maps.apple.com/place?coordinate=37.77,-122.41",
          },
          body: "",
        })),
      }
    );
    expect(googleToApple.success).toBe(false);
    if (!googleToApple.success) {
      expect(googleToApple.error.code).toBe("REDIRECT_SECURITY_REJECTED");
    }

    // Apple short link redirecting to Google Maps or external host MUST be rejected
    const appleToExternal = await resolveGoogleMapsLink(
      "https://maps.apple/p/CrossHostTest1",
      {
        fetcher: mockFetcher(() => ({
          status: 302,
          headers: {
            location: "https://www.google.com/maps/place/Seattle",
          },
          body: "",
        })),
      }
    );
    expect(appleToExternal.success).toBe(false);
    if (!appleToExternal.success) {
      expect(appleToExternal.error.code).toBe("REDIRECT_SECURITY_REJECTED");
    }
  });
});

describe("Apple Maps -> Google Maps Two-Way Conversion", () => {
  it("converts Unified /place with coordinate, name, and address to exact Google Maps pin + Plus Code", async () => {
    const res = await resolveGoogleMapsLink(
      "https://maps.apple.com/place?coordinate=37.819929,-122.478255&name=Golden%20Gate%20Bridge&address=San%20Francisco%2C%20CA&utm_source=share"
    );

    expect(res.success).toBe(true);
    if (!res.success) return;
    expect(res.sourceProvider).toBe("apple");
    expect(res.destinationType).toBe("place");
    expect(res.verificationStatus).toBe("verified");
    expect(res.directUrl).toBe(
      "https://www.google.com/maps/search/?api=1&query=37.819929%2C-122.478255"
    );
    expect(res.extracted.placeName).toBe("Golden Gate Bridge");
    expect(res.extracted.address).toBe("San Francisco, CA");
    expect(res.extracted.coordinates?.source).toBe("apple_coordinate");
    expect(res.extracted.strippedTrackingParams).toContain("utm_source");
    expect(res.appleMaps.supported).toBe(true);
    if (res.appleMaps.supported) {
      expect(res.appleMaps.url).not.toContain("utm_source");
    }
    expect(res.plusCode.supported).toBe(true);
    if (res.plusCode.supported) {
      expect(res.plusCode.code).toBe("849VRG9C+XMH");
    }
  });

  it("converts Unified /place with address only (no coords) to Google Maps search without Plus Code", async () => {
    const res = await resolveGoogleMapsLink(
      "https://maps.apple.com/place?name=Apple%20Park&address=One%20Apple%20Park%20Way%2C%20Cupertino%2C%20CA"
    );

    expect(res.success).toBe(true);
    if (!res.success) return;
    expect(res.sourceProvider).toBe("apple");
    expect(res.destinationType).toBe("place");
    expect(res.verificationStatus).toBe("accepted_unverified");
    expect(res.directUrl).toBe(
      "https://www.google.com/maps/search/?api=1&query=Apple%20Park%2C%20One%20Apple%20Park%20Way%2C%20Cupertino%2C%20CA"
    );
    expect(res.extracted.coordinates).toBeUndefined();
    expect(res.plusCode.supported).toBe(false);
  });

  it("converts Unified /search with center= keeping center strictly as viewportCoordinates (no Plus Code)", async () => {
    const res = await resolveGoogleMapsLink(
      "https://maps.apple.com/search?query=Specialty%20Coffee&center=37.7749,-122.4194"
    );

    expect(res.success).toBe(true);
    if (!res.success) return;
    expect(res.sourceProvider).toBe("apple");
    expect(res.destinationType).toBe("search");
    expect(res.verificationStatus).toBe("accepted_unverified");
    expect(res.directUrl).toBe(
      "https://www.google.com/maps/search/?api=1&query=Specialty%20Coffee"
    );
    expect(res.extracted.coordinates).toBeUndefined();
    expect(res.extracted.viewportCoordinates?.source).toBe("map_center");
    expect(res.plusCode.supported).toBe(false);
  });

  it("converts Unified /directions and Classic ?daddr=&saddr=&dirflg= with travelmode mapping", async () => {
    const unified = await resolveGoogleMapsLink(
      "https://maps.apple.com/directions?source=Seattle%2C%20WA&destination=Portland%2C%20OR&mode=cycling"
    );
    expect(unified.success).toBe(true);
    if (unified.success) {
      expect(unified.destinationType).toBe("directions");
      expect(unified.directUrl).toBe(
        "https://www.google.com/maps/dir/?api=1&destination=Portland%2C%20OR&origin=Seattle%2C%20WA&travelmode=bicycling"
      );
    }

    const classic = await resolveGoogleMapsLink(
      "https://maps.apple.com/?saddr=Times+Square&daddr=40.7829,-73.9654&dirflg=w"
    );
    expect(classic.success).toBe(true);
    if (classic.success) {
      expect(classic.destinationType).toBe("directions");
      expect(classic.directUrl).toBe(
        "https://www.google.com/maps/dir/?api=1&destination=40.7829%2C-73.9654&origin=Times%20Square&travelmode=walking"
      );
      expect(classic.extracted.coordinates?.source).toBe("directions_endpoint");
      expect(classic.plusCode.supported).toBe(true);
    }
  });

  it("converts Classic iOS Share Sheet URLs (ll + q + address + auid) accurately", async () => {
    const res = await resolveGoogleMapsLink(
      "https://maps.apple.com/?address=Cupertino,%20CA,%20United%20States&auid=1234567890&ll=37.334606,-122.009102&lsp=9902&q=Apple%20Park&t=m"
    );

    expect(res.success).toBe(true);
    if (!res.success) return;
    expect(res.sourceProvider).toBe("apple");
    expect(res.destinationType).toBe("place");
    expect(res.verificationStatus).toBe("verified");
    expect(res.extracted.placeName).toBe("Apple Park");
    expect(res.extracted.address).toBe("Cupertino, CA, United States");
    expect(res.directUrl).toBe(
      "https://www.google.com/maps/search/?api=1&query=37.334606%2C-122.009102"
    );
    expect(res.plusCode.supported).toBe(true);
  });

  it("treats Classic sll= as viewport search bias only, never as destination coordinates or Plus Code", async () => {
    const res = await resolveGoogleMapsLink(
      "https://maps.apple.com/?sll=37.7749,-122.4194&q=Coffee"
    );

    expect(res.success).toBe(true);
    if (!res.success) return;
    expect(res.destinationType).toBe("search");
    expect(res.verificationStatus).toBe("accepted_unverified");
    expect(res.extracted.coordinates).toBeUndefined();
    expect(res.extracted.viewportCoordinates?.source).toBe("apple_sll");
    expect(res.plusCode.supported).toBe(false);
    expect(res.directUrl).toBe(
      "https://www.google.com/maps/search/?api=1&query=Coffee"
    );
  });

  it("treats Dropped Pin labels on ll= as coordinates without inventing a business name", async () => {
    const res = await resolveGoogleMapsLink(
      "https://maps.apple.com/?ll=0,0&q=Dropped%20Pin"
    );

    expect(res.success).toBe(true);
    if (!res.success) return;
    expect(res.destinationType).toBe("coordinates");
    expect(res.extracted.placeName).toBeUndefined();
    expect(res.extracted.coordinates?.lat).toBe(0);
    expect(res.extracted.coordinates?.lng).toBe(0);
    expect(res.directUrl).toBe(
      "https://www.google.com/maps/search/?api=1&query=0%2C0"
    );
    expect(res.plusCode.supported).toBe(true);
  });

  it("honestly rejects out-of-range coordinates, Apple-only Place IDs, and viewport-only links", async () => {
    const badCoords = await resolveGoogleMapsLink(
      "https://maps.apple.com/?ll=95.0,-122.4"
    );
    expect(badCoords.success).toBe(false);
    if (!badCoords.success) expect(badCoords.error.code).toBe("INVALID_URL");

    const placeIdOnly = await resolveGoogleMapsLink(
      "https://maps.apple.com/place?place-id=I63B4D1D2C56A87"
    );
    expect(placeIdOnly.success).toBe(false);
    if (!placeIdOnly.success) {
      expect(placeIdOnly.error.code).toBe("DESTINATION_UNVERIFIED");
      expect(placeIdOnly.error.suggestion).toContain("Apple Place IDs");
    }

    const auidOnly = await resolveGoogleMapsLink(
      "https://maps.apple.com/?auid=1234567890"
    );
    expect(auidOnly.success).toBe(false);
    if (!auidOnly.success) {
      expect(auidOnly.error.code).toBe("DESTINATION_UNVERIFIED");
    }

    const viewportOnly = await resolveGoogleMapsLink(
      "https://maps.apple.com/search?center=37.7749,-122.4194"
    );
    expect(viewportOnly.success).toBe(false);
    if (!viewportOnly.success) {
      expect(viewportOnly.error.code).toBe("DESTINATION_UNVERIFIED");
    }
  });

  it("resolves redirecting maps.apple/p/ short links and reports honest error for opaque 200 HTML pages", async () => {
    const redirected = await resolveGoogleMapsLink(
      "https://maps.apple/p/ValidRedirect123",
      {
        fetcher: mockFetcher(() => ({
          status: 302,
          headers: {
            location:
              "https://maps.apple.com/place?coordinate=48.85837,2.294481&name=Eiffel%20Tower",
          },
          body: "",
        })),
      }
    );
    expect(redirected.success).toBe(true);
    if (redirected.success) {
      expect(redirected.sourceProvider).toBe("apple");
      expect(redirected.resolutionKind).toBe("resolved");
      expect(redirected.directUrl).toBe(
        "https://www.google.com/maps/search/?api=1&query=48.85837%2C2.294481"
      );
      expect(redirected.plusCode.supported).toBe(true);
    }

    const opaqueHtml = await resolveGoogleMapsLink(
      "https://maps.apple/p/OpaqueApplePlaceId",
      {
        fetcher: mockFetcher(() => ({
          status: 200,
          headers: { "content-type": "text/html" },
          body: "<html><title>Apple Maps</title></html>",
        })),
      }
    );
    expect(opaqueHtml.success).toBe(false);
    if (!opaqueHtml.success) {
      expect(opaqueHtml.error.code).toBe("DESTINATION_UNVERIFIED");
      expect(opaqueHtml.error.suggestion).toContain("maps.apple/p/");
    }
  });

  it("round-trips Apple Maps links cleanly through POST /api/fix", async () => {
    const req = new NextRequest("http://localhost:3000/api/fix", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "10.2.2.1",
      },
      body: JSON.stringify({
        url: "https://maps.apple.com/place?coordinate=35.658581,139.745433&name=Tokyo%20Tower",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      success: boolean;
      sourceProvider: string;
      directUrl: string;
      appleMaps: { supported: boolean; url?: string };
      plusCode: { supported: boolean; code?: string };
    };
    expect(body.success).toBe(true);
    expect(body.sourceProvider).toBe("apple");
    expect(body.directUrl).toBe(
      "https://www.google.com/maps/search/?api=1&query=35.658581%2C139.745433"
    );
    expect(body.appleMaps.supported).toBe(true);
    expect(body.plusCode.supported).toBe(true);
  });
});
