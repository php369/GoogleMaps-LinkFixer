import { describe, expect, it } from "vitest";
import {
  classifySubmittedInput,
  isPrivateOrReservedIPv4,
  isPrivateOrReservedIPv6,
  isPublicIpAddress,
  resolveAndVerifyPublicIps,
  resolveGoogleMapsLink,
  SecurityValidationError,
  SlidingWindowRateLimiter,
} from "@/lib/maps";
import type { HttpResponseData, SafeHttpFetcher } from "@/lib/maps";

function mockFetcher(
  handler: (url: URL, callIndex: number) => HttpResponseData | Promise<HttpResponseData>
): SafeHttpFetcher {
  let count = 0;
  return async (url: URL) => {
    const idx = count++;
    return handler(url, idx);
  };
}

describe("Input Classification & Strict Domain Validation", () => {
  it("accepts valid maps.app.goo.gl short links", () => {
    const res = classifySubmittedInput("https://maps.app.goo.gl/AbCdEf12345");
    expect(res.ok).toBe(true);
    expect(res.classification).toBe("VALID_SHORT_MAPS_URL");
  });

  it("accepts valid legacy goo.gl/maps short links", () => {
    const res = classifySubmittedInput("https://goo.gl/maps/XyZ98765");
    expect(res.ok).toBe(true);
    expect(res.classification).toBe("VALID_LEGACY_MAPS_URL");
  });

  it("rejects non-Maps goo.gl links", () => {
    const res = classifySubmittedInput("https://goo.gl/forms/AbCd123");
    expect(res.ok).toBe(false);
    expect(res.classification).toBe("NON_MAPS_GOOGLE_URL");
    if (!res.ok) expect(res.errorCode).toBe("NOT_A_MAPS_URL");
  });

  it("accepts google.com/maps, www.google.com/maps, and maps.google.com", () => {
    expect(
      classifySubmittedInput("https://google.com/maps/place/Seattle").classification
    ).toBe("VALID_FULL_MAPS_URL");
    expect(
      classifySubmittedInput("https://www.google.com/maps/place/Seattle").classification
    ).toBe("VALID_FULL_MAPS_URL");
    expect(
      classifySubmittedInput("https://maps.google.com/?q=47.6062,-122.3321").classification
    ).toBe("VALID_FULL_MAPS_URL");
  });

  it("rejects random plain text and invalid random URLs", () => {
    const plain = classifySubmittedInput("not a link at all");
    expect(plain.ok).toBe(false);
    expect(plain.classification).toBe("INVALID_URL");

    const randomSite = classifySubmittedInput("https://example.com/maps/place/test");
    expect(randomSite.ok).toBe(false);
    expect(randomSite.classification).toBe("UNSUPPORTED_DOMAIN");
    if (!randomSite.ok) expect(randomSite.errorCode).toBe("UNSUPPORTED_DOMAIN");
  });

  it("rejects deceptive fake Google hostnames and IDN/punycode lookalikes", () => {
    const deceptive = [
      "https://google.com.example.org/maps",
      "https://maps.app.goo.gl.example.com/abc123",
      "https://googlemaps.example.com/maps",
      "https://maps-google.com/maps",
      "https://xn--gogle-1qa.com/maps",
    ];
    for (const url of deceptive) {
      const res = classifySubmittedInput(url);
      expect(res.ok).toBe(false);
      expect(res.classification).toBe("UNSUPPORTED_DOMAIN");
    }
  });

  it("rejects Google Search and non-Maps Google URLs", () => {
    const search = classifySubmittedInput("https://www.google.com/search?q=coffee");
    expect(search.ok).toBe(false);
    expect(search.classification).toBe("NON_MAPS_GOOGLE_URL");
    if (!search.ok) expect(search.errorCode).toBe("NOT_A_MAPS_URL");

    const gmail = classifySubmittedInput("https://www.google.com/mail");
    expect(gmail.ok).toBe(false);
    expect(gmail.classification).toBe("NON_MAPS_GOOGLE_URL");
  });

  it("rejects malformed percent encoding", () => {
    const res = classifySubmittedInput("https://www.google.com/maps/place/%ZZ%20");
    expect(res.ok).toBe(false);
    expect(res.classification).toBe("MALFORMED_URL");
    if (!res.ok) expect(res.errorCode).toBe("INVALID_URL");
  });

  it("rejects embedded credentials in URLs", () => {
    const res = classifySubmittedInput("https://user:secret@maps.app.goo.gl/abc123");
    expect(res.ok).toBe(false);
    expect(res.classification).toBe("MALFORMED_URL");
    if (!res.ok) expect(res.errorCode).toBe("INVALID_URL");
  });

  it("rejects unsupported URL schemes and non-HTTPS schemes", () => {
    const badSchemes = [
      "http://maps.app.goo.gl/abc123",
      "javascript:alert(1)",
      "file:///etc/passwd",
      "data:text/html,<script>alert(1)</script>",
      "ftp://www.google.com/maps",
    ];
    for (const url of badSchemes) {
      const res = classifySubmittedInput(url);
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.errorCode).toBe("INVALID_URL");
    }
  });

  it("rejects non-standard ports and oversized input", () => {
    const badPort = classifySubmittedInput("https://maps.app.goo.gl:8443/abc123");
    expect(badPort.ok).toBe(false);
    if (!badPort.ok) expect(badPort.errorCode).toBe("INVALID_URL");

    const huge = `https://www.google.com/maps/place/${"a".repeat(2100)}`;
    const oversized = classifySubmittedInput(huge);
    expect(oversized.ok).toBe(false);
    expect(oversized.classification).toBe("MALFORMED_URL");
  });
});

describe("SSRF, IP & DNS Security Guards", () => {
  it("identifies private, loopback, link-local, CGNAT, and reserved IPs", () => {
    expect(isPrivateOrReservedIPv4("127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIPv4("10.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIPv4("172.16.5.4")).toBe(true);
    expect(isPrivateOrReservedIPv4("192.168.1.1")).toBe(true);
    expect(isPrivateOrReservedIPv4("169.254.169.254")).toBe(true);
    expect(isPrivateOrReservedIPv4("100.64.0.1")).toBe(true);
    expect(isPrivateOrReservedIPv4("142.250.190.78")).toBe(false);

    expect(isPrivateOrReservedIPv6("::1")).toBe(true);
    expect(isPrivateOrReservedIPv6("fe80::1")).toBe(true);
    expect(isPrivateOrReservedIPv6("fc00::1")).toBe(true);
    expect(isPrivateOrReservedIPv6("::ffff:127.0.0.1")).toBe(true);
    expect(isPublicIpAddress("2607:f8b0:4005:80b::200e")).toBe(true);
    expect(isPublicIpAddress("127.0.0.1")).toBe(false);
  });

  it("blocks DNS rebinding attempts returning private IPs and handles DNS failure", async () => {
    await expect(
      resolveAndVerifyPublicIps("maps.app.goo.gl", async () => ["127.0.0.1"])
    ).rejects.toThrow(SecurityValidationError);

    await expect(
      resolveAndVerifyPublicIps("maps.app.goo.gl", async () => ["169.254.169.254"])
    ).rejects.toThrow(SecurityValidationError);

    await expect(
      resolveAndVerifyPublicIps("maps.app.goo.gl", async () => {
        throw new Error("ENOTFOUND");
      })
    ).rejects.toThrow(SecurityValidationError);

    const publicIps = await resolveAndVerifyPublicIps(
      "maps.app.goo.gl",
      async () => ["142.250.190.78"]
    );
    expect(publicIps).toEqual(["142.250.190.78"]);
  });
});

describe("URL Resolution Pipeline (Full & Short Links)", () => {
  it("resolves a valid maps.app.goo.gl short link to a clean Place URL", async () => {
    const fetcher = mockFetcher(() => ({
      status: 302,
      headers: {
        location:
          "https://www.google.com/maps/place/Golden+Gate+Bridge/@37.8199286,-122.4782551,17z/data=!3m1!4b1!4m6!3m5!1s0x808586deffffffc3:0xcded13978370550d!8m2!3d37.8199286!4d-122.4782551!16zL20vMDM1cDM?entry=ttu&g_ep=EgoyMDI1",
      },
      body: "",
    }));

    const res = await resolveGoogleMapsLink("https://maps.app.goo.gl/test123", {
      fetcher,
    });

    expect(res.success).toBe(true);
    if (!res.success) return;
    expect(res.destinationType).toBe("place");
    expect(res.verificationStatus).toBe("verified");
    expect(res.redirectCount).toBe(1);
    expect(res.directUrl).not.toContain("entry=ttu");
    expect(res.directUrl).not.toContain("g_ep=");
    expect(res.directUrl).toContain("Golden+Gate+Bridge");
    expect(res.extracted.coordinates?.lat).toBeCloseTo(37.8199286, 5);
    expect(res.placeVerificationNote).toContain("Google Places API");
  });

  it("resolves a valid legacy goo.gl/maps short link", async () => {
    const fetcher = mockFetcher(() => ({
      status: 301,
      headers: {
        location: "https://www.google.com/maps/search/?api=1&query=Eiffel+Tower&query_place_id=ChIJLU7jZClu5kcR4PcOOO6p3I0&utm_source=share",
      },
      body: "",
    }));

    const res = await resolveGoogleMapsLink("https://goo.gl/maps/LegacyCode", {
      fetcher,
    });

    expect(res.success).toBe(true);
    if (!res.success) return;
    expect(res.classification).toBe("VALID_LEGACY_MAPS_URL");
    expect(res.destinationType).toBe("place");
    expect(res.extracted.placeId).toBe("ChIJLU7jZClu5kcR4PcOOO6p3I0");
    expect(res.directUrl).toContain("query_place_id=ChIJLU7jZClu5kcR4PcOOO6p3I0");
    expect(res.directUrl).not.toContain("utm_source=");
  });

  it("handles full Place, Search, Directions, Dropped Pin, Coordinate, and Place ID URLs", async () => {
    // 1. Place URL
    const placeRes = await resolveGoogleMapsLink(
      "https://www.google.com/maps/place/Tokyo+Tower/@35.6585805,139.7454329,17z/data=!4m6!3m5!1s0x60188bbd9009ec09:0x481a93f0d2a409dd!8m2!3d35.6585805!4d139.7454329!16zL20vMDJqY2Q?g_st=ic"
    );
    expect(placeRes.success).toBe(true);
    if (placeRes.success) {
      expect(placeRes.destinationType).toBe("place");
      expect(placeRes.directUrl).not.toContain("g_st=ic");
    }

    // 2. Search URL with multiple params & tracking stripped
    const searchRes = await resolveGoogleMapsLink(
      "https://www.google.com/maps/search/?api=1&query=specialty+coffee+seattle&hl=en&utm_medium=referral"
    );
    expect(searchRes.success).toBe(true);
    if (searchRes.success) {
      expect(searchRes.destinationType).toBe("search");
      expect(searchRes.extracted.query).toBe("specialty coffee seattle");
      expect(searchRes.directUrl).toContain("hl=en");
      expect(searchRes.directUrl).not.toContain("utm_medium");
    }

    // 3. Directions URL (must NOT be converted into a place search)
    const dirRes = await resolveGoogleMapsLink(
      "https://www.google.com/maps/dir/?api=1&origin=Seattle,+WA&destination=Portland,+OR&travelmode=driving"
    );
    expect(dirRes.success).toBe(true);
    if (dirRes.success) {
      expect(dirRes.destinationType).toBe("directions");
      expect(dirRes.extracted.directions?.origin).toBe("Seattle, WA");
      expect(dirRes.extracted.directions?.destination).toBe("Portland, OR");
      expect(dirRes.directUrl).toContain("/maps/dir/");
      expect(dirRes.directUrl).toContain("travelmode=driving");
    }

    // 4. Dropped pin URL (DMS coordinates in /maps/place/...)
    const pinRes = await resolveGoogleMapsLink(
      "https://www.google.com/maps/place/37%C2%B046'29.6%22N+122%C2%B025'09.8%22W/@37.774889,-122.419389,17z/data=!3m1!4b1!4m4!3m3!8m2!3d37.774889!4d-122.419389"
    );
    expect(pinRes.success).toBe(true);
    if (pinRes.success) {
      expect(pinRes.destinationType).toBe("coordinates");
      expect(pinRes.extracted.coordinates?.lat).toBeCloseTo(37.774889, 5);
    }

    // 5. Coordinate URL on maps.google.com with extra tracking & fragment
    const coordRes = await resolveGoogleMapsLink(
      "https://maps.google.com/?q=40.7484,-73.9857&shorturl=1&fbclid=xyz#section"
    );
    expect(coordRes.success).toBe(true);
    if (coordRes.success) {
      expect(coordRes.destinationType).toBe("coordinates");
      expect(coordRes.directUrl).toBe(
        "https://www.google.com/maps?q=40.7484%2C-73.9857#section"
      );
    }

    // 6. Place ID URL
    const placeIdRes = await resolveGoogleMapsLink(
      "https://www.google.com/maps/search/?api=1&query=Googleplex&query_place_id=ChIJj61dQgK6j4AR4GeTYWZsKWw"
    );
    expect(placeIdRes.success).toBe(true);
    if (placeIdRes.success) {
      expect(placeIdRes.destinationType).toBe("place");
      expect(placeIdRes.extracted.placeId).toBe("ChIJj61dQgK6j4AR4GeTYWZsKWw");
    }
  });

  it("marks bare viewport coordinate URLs as accepted_unverified and rejects destinationless Maps homepages", async () => {
    const partialRes = await resolveGoogleMapsLink(
      "https://www.google.com/maps/@37.7749,-122.4194,15z"
    );
    expect(partialRes.success).toBe(true);
    if (partialRes.success) {
      expect(partialRes.verificationStatus).toBe("accepted_unverified");
      expect(partialRes.directUrl).toBe(
        "https://www.google.com/maps/@37.7749,-122.4194,15z"
      );
    }

    const blankMaps = await resolveGoogleMapsLink(
      "https://www.google.com/maps?hl=en"
    );
    expect(blankMaps.success).toBe(false);
    if (!blankMaps.success) {
      expect(blankMaps.error.code).toBe("DESTINATION_UNVERIFIED");
    }
  });

  it("accepts incomplete directions interface URLs without origin or destination", async () => {
    const dirInterface = await resolveGoogleMapsLink(
      "https://www.google.com/maps/dir/?api=1"
    );
    expect(dirInterface.success).toBe(true);
    if (dirInterface.success) {
      expect(dirInterface.destinationType).toBe("directions");
      expect(dirInterface.verificationStatus).toBe("incomplete");
      expect(dirInterface.directUrl).toBe(
        "https://www.google.com/maps/dir/?api=1"
      );
    }

    const dirModeOnly = await resolveGoogleMapsLink(
      "https://www.google.com/maps/dir/?api=1&travelmode=transit"
    );
    expect(dirModeOnly.success).toBe(true);
    if (dirModeOnly.success) {
      expect(dirModeOnly.verificationStatus).toBe("incomplete");
      expect(dirModeOnly.extracted.directions?.travelMode).toBe("transit");
    }
  });

  it("validates coordinates strictly: preserves 0,0 and text searches while rejecting out-of-range pairs", async () => {
    // 0,0 coordinates must be preserved cleanly
    const zeroZero = await resolveGoogleMapsLink(
      "https://www.google.com/maps?q=0,0"
    );
    expect(zeroZero.success).toBe(true);
    if (zeroZero.success) {
      expect(zeroZero.destinationType).toBe("coordinates");
      expect(zeroZero.verificationStatus).toBe("verified");
      expect(zeroZero.extracted.coordinates).toEqual({
        lat: 0,
        lng: 0,
        latText: "0",
        lngText: "0",
        source: "query_param",
      });
      expect(zeroZero.plusCode.supported).toBe(true);
    }

    const zeroViewport = await resolveGoogleMapsLink(
      "https://www.google.com/maps/@0,0,4z"
    );
    expect(zeroViewport.success).toBe(true);
    if (zeroViewport.success) {
      expect(zeroViewport.extracted.coordinates).toBeUndefined();
      expect(zeroViewport.extracted.viewportCoordinates).toEqual({
        lat: 0,
        lng: 0,
        latText: "0",
        lngText: "0",
        source: "viewport_at",
        zoom: 4,
      });
      expect(zeroViewport.plusCode.supported).toBe(false);
    }

    // Legitimate numeric-containing text search must still work
    const streetSearch = await resolveGoogleMapsLink(
      "https://www.google.com/maps/search/?api=1&query=123+Main+Street"
    );
    expect(streetSearch.success).toBe(true);
    if (streetSearch.success) {
      expect(streetSearch.destinationType).toBe("search");
      expect(streetSearch.verificationStatus).toBe("accepted_unverified");
      expect(streetSearch.extracted.query).toBe("123 Main Street");
    }

    // Out-of-range coordinate pairs must be rejected
    const badCoords = [
      "https://www.google.com/maps?q=95.123,-122.4194",
      "https://www.google.com/maps?q=37.7749,190.5",
      "https://www.google.com/maps/@-91.0,10.0,15z",
      "https://maps.google.com/?ll=45.0,-181.0",
    ];
    for (const url of badCoords) {
      const res = await resolveGoogleMapsLink(url);
      expect(res.success).toBe(false);
    }
  });

  it("distinguishes identifiable places (with ftid/Place ID) from plain text place/search URLs and strips shh param", async () => {
    const fetcher = mockFetcher(() => ({
      status: 302,
      headers: {
        location:
          "https://maps.google.com/?q=Sample+Landmark&ftid=0x395f5900754162e1:0xb86008205638d6cf&shh=CAE",
      },
      body: "",
    }));

    const resolvedFtid = await resolveGoogleMapsLink(
      "https://maps.app.goo.gl/HN1qBQ8RW77HxwSY7",
      { fetcher }
    );
    expect(resolvedFtid.success).toBe(true);
    if (resolvedFtid.success) {
      expect(resolvedFtid.resolutionKind).toBe("resolved");
      expect(resolvedFtid.verificationStatus).toBe("verified");
      expect(resolvedFtid.extracted.ftid).toBe(
        "0x395f5900754162e1:0xb86008205638d6cf"
      );
      expect(resolvedFtid.directUrl).not.toContain("shh=CAE");
    }

    const unverifiedPlaceText = await resolveGoogleMapsLink(
      "https://www.google.com/maps/place/Some+Unverified+Name"
    );
    expect(unverifiedPlaceText.success).toBe(true);
    if (unverifiedPlaceText.success) {
      expect(unverifiedPlaceText.resolutionKind).toBe("direct");
      expect(unverifiedPlaceText.verificationStatus).toBe("accepted_unverified");
    }
  });

  it("supports Google's documented Maps shortlist URLs and shared placelist URLs", async () => {
    const shortlist = await resolveGoogleMapsLink(
      "https://www.google.com/maps/@?api=1&map_action=shortlist&place_ids=ChIJj61dQgK6j4AR4GeTYWZsKWw,ChIJN1t_tDeuEmsRUsoyG83frY4&utm_source=test"
    );
    expect(shortlist.success).toBe(true);
    if (shortlist.success) {
      expect(shortlist.destinationType).toBe("other");
      expect(shortlist.verificationStatus).toBe("verified");
      expect(shortlist.extracted.placeIds).toEqual([
        "ChIJj61dQgK6j4AR4GeTYWZsKWw",
        "ChIJN1t_tDeuEmsRUsoyG83frY4",
      ]);
      expect(shortlist.directUrl).toBe(
        "https://www.google.com/maps/@?api=1&map_action=shortlist&place_ids=ChIJj61dQgK6j4AR4GeTYWZsKWw%2CChIJN1t_tDeuEmsRUsoyG83frY4"
      );
    }

    const incompleteShortlist = await resolveGoogleMapsLink(
      "https://www.google.com/maps/@?api=1&map_action=shortlist"
    );
    expect(incompleteShortlist.success).toBe(true);
    if (incompleteShortlist.success) {
      expect(incompleteShortlist.verificationStatus).toBe("incomplete");
    }

    const placelist = await resolveGoogleMapsLink(
      "https://www.google.com/maps/placelists/list/PiSwyqmbpwpP_Nr5sAang4x5QxbKwA"
    );
    expect(placelist.success).toBe(true);
    if (placelist.success) {
      expect(placelist.destinationType).toBe("other");
      expect(placelist.verificationStatus).toBe("accepted_unverified");
    }
  });

  it("handles iOS share-sheet query params, trailing slashes, UTF-8 place names, and map_action=map", async () => {
    // maps.app.goo.gl with ?g_st=ic and trailing slash
    expect(
      classifySubmittedInput("https://maps.app.goo.gl/AbCdEf123?g_st=ic").ok
    ).toBe(true);
    expect(
      classifySubmittedInput("https://maps.app.goo.gl/AbCdEf123/").ok
    ).toBe(true);
    expect(
      classifySubmittedInput("https://goo.gl/maps/Legacy123/").ok
    ).toBe(true);

    // UTF-8 place name
    const utf8Place = await resolveGoogleMapsLink(
      "https://www.google.com/maps/place/東京タワー/@35.6585805,139.7454329,17z"
    );
    expect(utf8Place.success).toBe(true);
    if (utf8Place.success) {
      expect(utf8Place.extracted.placeName).toBe("東京タワー");
    }

    // map_action=map complete (pinless viewport center) and incomplete
    const mapActionComplete = await resolveGoogleMapsLink(
      "https://www.google.com/maps/@?api=1&map_action=map&center=37.7749,-122.4194&zoom=15"
    );
    expect(mapActionComplete.success).toBe(true);
    if (mapActionComplete.success) {
      expect(mapActionComplete.destinationType).toBe("coordinates");
      expect(mapActionComplete.verificationStatus).toBe("accepted_unverified");
      expect(mapActionComplete.extracted.coordinates).toBeUndefined();
      expect(mapActionComplete.extracted.viewportCoordinates?.source).toBe("map_center");
      expect(mapActionComplete.plusCode.supported).toBe(false);
      expect(mapActionComplete.appleMaps.supported).toBe(false);
    }

    const mapActionIncomplete = await resolveGoogleMapsLink(
      "https://www.google.com/maps/@?api=1&map_action=map"
    );
    expect(mapActionIncomplete.success).toBe(true);
    if (mapActionIncomplete.success) {
      expect(mapActionIncomplete.verificationStatus).toBe("incomplete");
    }
  });

  it("handles relative redirects cleanly within Google Maps domains", async () => {
    const fetcher = mockFetcher((_url, idx) => {
      if (idx === 0) {
        return {
          status: 302,
          headers: { location: "https://www.google.com/maps" },
          body: "",
        };
      }
      return {
        status: 302,
        headers: { location: "/maps/place/Central+Park/@40.7829,-73.9654,15z" },
        body: "",
      };
    });

    const res = await resolveGoogleMapsLink("https://maps.app.goo.gl/relTest", {
      fetcher,
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.directUrl).toBe(
        "https://www.google.com/maps/place/Central+Park/@40.7829,-73.9654,15z"
      );
    }
  });

  it("blocks redirects to external domains, localhost, and private IPs", async () => {
    const externalRes = await resolveGoogleMapsLink("https://maps.app.goo.gl/ext1", {
      fetcher: mockFetcher(() => ({
        status: 302,
        headers: { location: "https://evil.example.com/steal" },
        body: "",
      })),
    });
    expect(externalRes.success).toBe(false);
    if (!externalRes.success) {
      expect(externalRes.error.code).toBe("REDIRECT_SECURITY_REJECTED");
    }

    const localhostRes = await resolveGoogleMapsLink("https://maps.app.goo.gl/loc1", {
      fetcher: mockFetcher(() => ({
        status: 302,
        headers: { location: "https://localhost/maps" },
        body: "",
      })),
    });
    expect(localhostRes.success).toBe(false);
    if (!localhostRes.success) {
      expect(localhostRes.error.code).toBe("REDIRECT_SECURITY_REJECTED");
    }

    const privateIpRes = await resolveGoogleMapsLink("https://maps.app.goo.gl/ip1", {
      fetcher: mockFetcher(() => ({
        status: 302,
        headers: { location: "https://127.0.0.1/maps" },
        body: "",
      })),
    });
    expect(privateIpRes.success).toBe(false);
    if (!privateIpRes.success) {
      expect(privateIpRes.error.code).toBe("REDIRECT_SECURITY_REJECTED");
    }
  });

  it("detects redirect loops and excessive redirect counts", async () => {
    const loopRes = await resolveGoogleMapsLink("https://maps.app.goo.gl/loopA", {
      fetcher: mockFetcher((url) => ({
        status: 302,
        headers: {
          location: url.pathname.includes("loopA")
            ? "https://maps.app.goo.gl/loopB"
            : "https://maps.app.goo.gl/loopA",
        },
        body: "",
      })),
    });
    expect(loopRes.success).toBe(false);
    if (!loopRes.success) {
      expect(loopRes.error.code).toBe("REDIRECT_LOOP");
    }

    const tooManyRes = await resolveGoogleMapsLink("https://maps.app.goo.gl/hop0", {
      maxRedirects: 3,
      fetcher: mockFetcher((_url, idx) => ({
        status: 302,
        headers: { location: `https://maps.app.goo.gl/hop${idx + 1}` },
        body: "",
      })),
    });
    expect(tooManyRes.success).toBe(false);
    if (!tooManyRes.success) {
      expect(tooManyRes.error.code).toBe("TOO_MANY_REDIRECTS");
    }
  });

  it("handles HTTP 404, 429, 500, missing Location header, and timeouts", async () => {
    const notFound = await resolveGoogleMapsLink("https://maps.app.goo.gl/missing", {
      fetcher: mockFetcher(() => ({ status: 404, headers: {}, body: "Not Found" })),
    });
    expect(notFound.success).toBe(false);
    if (!notFound.success) expect(notFound.error.code).toBe("SHORT_LINK_NOT_FOUND");

    const rateLimited = await resolveGoogleMapsLink("https://maps.app.goo.gl/rl", {
      fetcher: mockFetcher(() => ({ status: 429, headers: {}, body: "" })),
    });
    expect(rateLimited.success).toBe(false);
    if (!rateLimited.success) expect(rateLimited.error.code).toBe("GOOGLE_ACCESS_DENIED");

    const serverErr = await resolveGoogleMapsLink("https://maps.app.goo.gl/err500", {
      fetcher: mockFetcher(() => ({ status: 500, headers: {}, body: "Server Error" })),
    });
    expect(serverErr.success).toBe(false);
    if (!serverErr.success) expect(serverErr.error.code).toBe("UNEXPECTED_RESPONSE");

    const missingLoc = await resolveGoogleMapsLink("https://maps.app.goo.gl/noloc", {
      fetcher: mockFetcher(() => ({ status: 302, headers: {}, body: "" })),
    });
    expect(missingLoc.success).toBe(false);
    if (!missingLoc.success) expect(missingLoc.error.code).toBe("UNEXPECTED_RESPONSE");

    const timeoutRes = await resolveGoogleMapsLink("https://maps.app.goo.gl/slow", {
      fetcher: async () => {
        throw new SecurityValidationError("TIMEOUT", "Request timed out");
      },
    });
    expect(timeoutRes.success).toBe(false);
    if (!timeoutRes.success) expect(timeoutRes.error.code).toBe("TIMEOUT");
  });

  it("rejects CAPTCHA pages, consent interstitials, and unexpected HTML responses", async () => {
    const captchaRes = await resolveGoogleMapsLink("https://maps.app.goo.gl/cap1", {
      fetcher: mockFetcher(() => ({
        status: 200,
        headers: { "content-type": "text/html" },
        body: "<html><body>Our systems have detected unusual traffic from your computer network. <div class='g-recaptcha'></div></body></html>",
      })),
    });
    expect(captchaRes.success).toBe(false);
    if (!captchaRes.success) expect(captchaRes.error.code).toBe("GOOGLE_ACCESS_DENIED");

    const consentRedirect = await resolveGoogleMapsLink("https://maps.app.goo.gl/con1", {
      fetcher: mockFetcher(() => ({
        status: 302,
        headers: { location: "https://consent.google.com/m?continue=https://www.google.com/maps" },
        body: "",
      })),
    });
    expect(consentRedirect.success).toBe(false);
    if (!consentRedirect.success) {
      expect(consentRedirect.error.code).toBe("GOOGLE_ACCESS_DENIED");
    }

    const consentBody = await resolveGoogleMapsLink("https://maps.app.goo.gl/con2", {
      fetcher: mockFetcher(() => ({
        status: 200,
        headers: { "content-type": "text/html" },
        body: "<html><body>Before you continue to Google</body></html>",
      })),
    });
    expect(consentBody.success).toBe(false);
    if (!consentBody.success) {
      expect(consentBody.error.code).toBe("GOOGLE_ACCESS_DENIED");
    }

    const htmlRes = await resolveGoogleMapsLink("https://maps.app.goo.gl/html1", {
      fetcher: mockFetcher(() => ({
        status: 200,
        headers: { "content-type": "text/html" },
        body: "<html><body><h1>Dynamic Link Preview</h1></body></html>",
      })),
    });
    expect(htmlRes.success).toBe(false);
    if (!htmlRes.success) expect(htmlRes.error.code).toBe("UNEXPECTED_RESPONSE");
  });
});

describe("Sliding Window Rate Limiter", () => {
  it("allows up to maxRequests within window and blocks excess", () => {
    const limiter = new SlidingWindowRateLimiter({ windowMs: 10000, maxRequests: 2 });
    const now = 100_000;
    expect(limiter.check("1.2.3.4", now).allowed).toBe(true);
    expect(limiter.check("1.2.3.4", now + 100).allowed).toBe(true);
    const blocked = limiter.check("1.2.3.4", now + 200);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Next window opens cleanly
    expect(limiter.check("1.2.3.4", now + 10_500).allowed).toBe(true);
  });
});
