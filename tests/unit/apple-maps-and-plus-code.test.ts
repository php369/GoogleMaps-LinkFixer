import { describe, expect, it } from "vitest";
import {
  decodeOpenLocationCode,
  encodeOpenLocationCode,
  formatPreservedCoordinate,
  generateAppleMapsUrl,
  generatePlusCodeFromCoordinates,
  inspectCoordinatePair,
  isFullOpenLocationCode,
  isValidOpenLocationCode,
  resolveGoogleMapsLink,
  splitPlaceNameAndAddress,
} from "@/lib/maps";
import type { HttpResponseData, SafeHttpFetcher } from "@/lib/maps";

function mockFetcher(response: HttpResponseData): SafeHttpFetcher {
  return async () => response;
}

describe("Coordinate Extraction, Precision & Viewport Distinction", () => {
  it("validates positive, negative, equator, prime meridian, 0,0, and ±90/±180 boundaries", async () => {
    const validCases = [
      { url: "https://www.google.com/maps?q=37.422,-122.084", lat: 37.422, lng: -122.084, latText: "37.422", lngText: "-122.084" },
      { url: "https://www.google.com/maps?q=-33.8688,151.2093", lat: -33.8688, lng: 151.2093, latText: "-33.8688", lngText: "151.2093" },
      { url: "https://www.google.com/maps?q=0,10.5", lat: 0, lng: 10.5, latText: "0", lngText: "10.5" },
      { url: "https://www.google.com/maps?q=51.4779,0", lat: 51.4779, lng: 0, latText: "51.4779", lngText: "0" },
      { url: "https://www.google.com/maps?q=0,0", lat: 0, lng: 0, latText: "0", lngText: "0" },
      { url: "https://www.google.com/maps?q=90,180", lat: 90, lng: 180, latText: "90", lngText: "180" },
      { url: "https://www.google.com/maps?q=-90,-180", lat: -90, lng: -180, latText: "-90", lngText: "-180" },
    ];

    for (const tc of validCases) {
      const res = await resolveGoogleMapsLink(tc.url);
      expect(res.success).toBe(true);
      if (!res.success) continue;
      expect(res.extracted.coordinates?.lat).toBe(tc.lat);
      expect(res.extracted.coordinates?.lng).toBe(tc.lng);
      expect(res.extracted.coordinates?.latText).toBe(tc.latText);
      expect(res.extracted.coordinates?.lngText).toBe(tc.lngText);
      expect(res.appleMaps.supported).toBe(true);
      expect(res.plusCode.supported).toBe(true);
    }
  });

  it("rejects out-of-range coordinates and malformed coordinate pairs", async () => {
    const invalid = [
      "https://www.google.com/maps?q=90.0001,0",
      "https://www.google.com/maps?q=-90.1,10",
      "https://www.google.com/maps?q=10,180.0001",
      "https://www.google.com/maps?q=10,-180.5",
      "https://maps.google.com/?ll=not-coords",
      "https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=abc,def",
    ];
    for (const url of invalid) {
      const res = await resolveGoogleMapsLink(url);
      expect(res.success).toBe(false);
    }
  });

  it("preserves original coordinate precision and caps excessive tails cleanly", () => {
    expect(formatPreservedCoordinate("37.422", 37.422)).toBe("37.422");
    expect(formatPreservedCoordinate("37.42200", 37.422)).toBe("37.42200");
    expect(formatPreservedCoordinate("37.422054112345678", 37.422054112345678)).toBe(
      "37.42205411"
    );
    expect(inspectCoordinatePair("123 Main Street").kind).toBe("not_coords");
    expect(inspectCoordinatePair("95.1,10.2").kind).toBe("out_of_range");
  });

  it("prioritizes !3d!4d destination coordinates over offset @lat,lng viewport coordinates", async () => {
    const res = await resolveGoogleMapsLink(
      "https://www.google.com/maps/place/Googleplex/@37.4210000,-122.0800000,17z/data=!3m1!4b1!4m6!3m5!1s0x808fba02425dad8f:0x6c296c66619367e0!8m2!3d37.4220541!4d-122.0853242"
    );
    expect(res.success).toBe(true);
    if (!res.success) return;

    // Destination coords come from !3d!4d, NOT viewport @37.421,-122.08
    expect(res.extracted.coordinates?.source).toBe("data_pin");
    expect(res.extracted.coordinates?.lat).toBe(37.4220541);
    expect(res.extracted.coordinates?.lng).toBe(-122.0853242);
    expect(res.extracted.viewportCoordinates?.lat).toBe(37.421);
    expect(res.plusCode.supported).toBe(true);
    if (res.plusCode.supported) {
      expect(res.plusCode.code).toBe(
        encodeOpenLocationCode(37.4220541, -122.0853242, 11)
      );
    }
  });

  it("does not promote viewport-only @lat,lng into destination coordinates or Plus Code", async () => {
    const viewportOnly = await resolveGoogleMapsLink(
      "https://www.google.com/maps/@37.7749,-122.4194,15z"
    );
    expect(viewportOnly.success).toBe(true);
    if (viewportOnly.success) {
      expect(viewportOnly.extracted.coordinates).toBeUndefined();
      expect(viewportOnly.extracted.viewportCoordinates?.lat).toBe(37.7749);
      expect(viewportOnly.plusCode.supported).toBe(false);
      expect(viewportOnly.appleMaps.supported).toBe(false);
    }

    const placeWithViewportOnly = await resolveGoogleMapsLink(
      "https://www.google.com/maps/place/Eiffel+Tower/@48.8584,2.2945,17z"
    );
    expect(placeWithViewportOnly.success).toBe(true);
    if (placeWithViewportOnly.success) {
      expect(placeWithViewportOnly.extracted.coordinates).toBeUndefined();
      expect(placeWithViewportOnly.plusCode.supported).toBe(false);
      // Apple Maps uses /search with viewport center bias instead of a pin!
      expect(placeWithViewportOnly.appleMaps.supported).toBe(true);
      if (placeWithViewportOnly.appleMaps.supported) {
        expect(placeWithViewportOnly.appleMaps.kind).toBe("search");
        expect(placeWithViewportOnly.appleMaps.url).toBe(
          "https://maps.apple.com/search?query=Eiffel%20Tower&center=48.8584%2C2.2945"
        );
      }
    }
  });
});

describe("Apple Maps URL Generation", () => {
  it("handles place name only, address only, name + address, and name + address + coords", async () => {
    expect(splitPlaceNameAndAddress("Eiffel Tower")).toEqual({
      placeName: "Eiffel Tower",
    });
    expect(
      splitPlaceNameAndAddress("1600 Amphitheatre Pkwy, Mountain View, CA 94043")
    ).toEqual({
      address: "1600 Amphitheatre Pkwy, Mountain View, CA 94043",
    });
    expect(
      splitPlaceNameAndAddress("Googleplex, 1600 Amphitheatre Pkwy, Mountain View, CA")
    ).toEqual({
      placeName: "Googleplex",
      address: "1600 Amphitheatre Pkwy, Mountain View, CA",
    });

    const addressOnly = await resolveGoogleMapsLink(
      "https://www.google.com/maps/place/1600+Amphitheatre+Pkwy,+Mountain+View,+CA+94043"
    );
    expect(addressOnly.success).toBe(true);
    if (addressOnly.success && addressOnly.appleMaps.supported) {
      expect(addressOnly.appleMaps.kind).toBe("search");
      expect(addressOnly.appleMaps.url).toBe(
        "https://maps.apple.com/search?query=1600%20Amphitheatre%20Pkwy%2C%20Mountain%20View%2C%20CA%2094043"
      );
    }

    const nameAddressCoords = await resolveGoogleMapsLink(
      "https://www.google.com/maps/place/Googleplex,+1600+Amphitheatre+Pkwy,+Mountain+View,+CA/@37.422,-122.084,17z/data=!3m1!1s0x1:0x2!8m2!3d37.4220541!4d-122.0853242"
    );
    expect(nameAddressCoords.success).toBe(true);
    if (nameAddressCoords.success && nameAddressCoords.appleMaps.supported) {
      expect(nameAddressCoords.appleMaps.kind).toBe("place");
      expect(nameAddressCoords.appleMaps.url).toBe(
        "https://maps.apple.com/place?coordinate=37.4220541%2C-122.0853242&name=Googleplex&address=1600%20Amphitheatre%20Pkwy%2C%20Mountain%20View%2C%20CA"
      );
    }
  });

  it("handles Unicode, non-English names, punctuation, and search queries safely", async () => {
    const unicodePlace = await resolveGoogleMapsLink(
      "https://www.google.com/maps/place/東京タワー/data=!3m1!1s0x1:0x2!8m2!3d35.6585805!4d139.7454329"
    );
    expect(unicodePlace.success).toBe(true);
    if (unicodePlace.success && unicodePlace.appleMaps.supported) {
      expect(unicodePlace.appleMaps.url).toContain(
        encodeURIComponent("東京タワー")
      );
      expect(unicodePlace.appleMaps.url).toContain("coordinate=35.6585805%2C139.7454329");
    }

    const punctuationSearch = await resolveGoogleMapsLink(
      "https://www.google.com/maps/search/?api=1&query=Joe%27s+Pizza+%26+Pasta%2C+NY"
    );
    expect(punctuationSearch.success).toBe(true);
    if (punctuationSearch.success) {
      expect(punctuationSearch.plusCode.supported).toBe(false);
      expect(punctuationSearch.appleMaps.supported).toBe(true);
      if (punctuationSearch.appleMaps.supported) {
        expect(punctuationSearch.appleMaps.kind).toBe("search");
        expect(punctuationSearch.appleMaps.url).toBe(
          "https://maps.apple.com/search?query=Joe's%20Pizza%20%26%20Pasta%2C%20NY"
        );
      }
    }

    const numericSearch = await resolveGoogleMapsLink(
      "https://www.google.com/maps/search/?api=1&query=123+Main+Street"
    );
    expect(numericSearch.success).toBe(true);
    if (numericSearch.success) {
      expect(numericSearch.extracted.coordinates).toBeUndefined();
      expect(numericSearch.plusCode.supported).toBe(false);
      expect(numericSearch.appleMaps.supported).toBe(true);
    }
  });

  it("generates Apple Maps directions for complete routes and rejects Google Place ID only / incomplete links", async () => {
    const directionsRes = await resolveGoogleMapsLink(
      "https://www.google.com/maps/dir/?api=1&origin=San+Francisco,+CA&destination=Mountain+View,+CA&travelmode=driving"
    );
    expect(directionsRes.success).toBe(true);
    if (directionsRes.success && directionsRes.appleMaps.supported) {
      expect(directionsRes.appleMaps.kind).toBe("directions");
      expect(directionsRes.appleMaps.url).toBe(
        "https://maps.apple.com/directions?destination=Mountain%20View%2C%20CA&source=San%20Francisco%2C%20CA&mode=driving"
      );
    }

    // Place ID only (no query, name, address, or coordinates) -> must NOT fabricate Apple Maps URL
    const placeIdOnly = await resolveGoogleMapsLink(
      "https://www.google.com/maps?place_id=ChIJj61dQgK6j4AR4GeTYWZsKWw"
    );
    expect(placeIdOnly.success).toBe(true);
    if (placeIdOnly.success) {
      expect(placeIdOnly.appleMaps.supported).toBe(false);
      expect(placeIdOnly.plusCode.supported).toBe(false);
    }

    // Shortlist of Place IDs only -> must NOT treat Google Place IDs as Apple Place IDs
    const shortlistOnly = await resolveGoogleMapsLink(
      "https://www.google.com/maps/@?api=1&map_action=shortlist&place_ids=ChIJj61dQgK6j4AR4GeTYWZsKWw,ChIJN1t_tDeuEmsRUsoyG83frY4"
    );
    expect(shortlistOnly.success).toBe(true);
    if (shortlistOnly.success) {
      expect(shortlistOnly.appleMaps.supported).toBe(false);
      expect(shortlistOnly.plusCode.supported).toBe(false);
    }

    // Incomplete directions -> Apple Maps unsupported, Google Maps preserved
    const incompleteDir = await resolveGoogleMapsLink(
      "https://www.google.com/maps/dir/?api=1"
    );
    expect(incompleteDir.success).toBe(true);
    if (incompleteDir.success) {
      expect(incompleteDir.appleMaps.supported).toBe(false);
      expect(incompleteDir.plusCode.supported).toBe(false);
    }

    // Short link resolving to a Place with coords -> generates both Apple Maps and Plus Code
    const shortRes = await resolveGoogleMapsLink("https://maps.app.goo.gl/DPre4ixRRaHnqRot9", {
      fetcher: mockFetcher({
        status: 302,
        headers: {
          location:
            "https://www.google.com/maps/place/Googleplex/@37.4225259,162.9349483,12468087m/data=!3m1!1e3!4m7!3m6!1s0x808fba02425dad8f:0x6c296c66619367e0!8m2!3d37.4220541!4d-122.0853242?entry=ttu",
        },
        body: "",
      }),
    });
    expect(shortRes.success).toBe(true);
    if (shortRes.success) {
      expect(shortRes.appleMaps.supported).toBe(true);
      expect(shortRes.plusCode.supported).toBe(true);
    }
  });
});

describe("Official Open Location Code (Plus Code) Algorithm & Test Vectors", () => {
  it("matches official google/open-location-code encoding.csv test vectors", () => {
    const vectors: Array<[number, number, number, string]> = [
      [20.375, 2.775, 6, "7FG49Q00+"],
      [20.3700625, 2.7821875, 10, "7FG49QCJ+2V"],
      [20.3701125, 2.782234375, 11, "7FG49QCJ+2VX"],
      [20.3701135, 2.78223535156, 13, "7FG49QCJ+2VXGJ"],
      [47.0000625, 8.0000625, 10, "8FVC2222+22"],
      [-41.2730625, 174.7859375, 10, "4VCPPQGP+Q9"],
      [0.5, -179.5, 4, "62G20000+"],
      [-89.5, -179.5, 4, "22220000+"],
      [20.5, 2.5, 4, "7FG40000+"],
      [-89.9999375, -179.9999375, 10, "22222222+22"],
      [0.5, 179.5, 4, "6VGX0000+"],
      [1, 1, 11, "6FH32222+222"],
      [90, 1, 4, "CFX30000+"],
      [90, 1, 10, "CFX3X2X2+X2"],
      [1, 180, 4, "62H20000+"],
      [37.539669125, -122.375069724, 15, "849VGJQF+VX7QR3J"],
    ];

    for (const [lat, lng, len, expected] of vectors) {
      expect(encodeOpenLocationCode(lat, lng, len)).toBe(expected);
      expect(isValidOpenLocationCode(expected)).toBe(true);
      expect(isFullOpenLocationCode(expected)).toBe(true);
    }
  });

  it("handles global continents (including India), 0,0, boundary coordinates, and encode/decode round-trips", () => {
    const globalPoints = [
      { lat: 0, lng: 0, latText: "0", lngText: "0" }, // Gulf of Guinea (0,0)
      { lat: 27.1751448, lng: 78.0421422, latText: "27.1751448", lngText: "78.0421422" }, // Agra, India
      { lat: 21.7645, lng: 72.1519, latText: "21.7645", lngText: "72.1519" }, // Bhavnagar, India
      { lat: -1.2920659, lng: 36.8219462, latText: "-1.2920659", lngText: "36.8219462" }, // Nairobi, Kenya
      { lat: -23.5505199, lng: -46.6333094, latText: "-23.5505199", lngText: "-46.6333094" }, // São Paulo, Brazil
      { lat: 35.6585805, lng: 139.7454329, latText: "35.6585805", lngText: "139.7454329" }, // Tokyo, Japan
      { lat: -90, lng: -180, latText: "-90", lngText: "-180" }, // SW boundary
      { lat: 90, lng: 180, latText: "90", lngText: "180" }, // NE boundary
    ];

    for (const pt of globalPoints) {
      const plus = generatePlusCodeFromCoordinates({
        lat: pt.lat,
        lng: pt.lng,
        latText: pt.latText,
        lngText: pt.lngText,
        source: "query_param",
      });
      expect(plus.supported).toBe(true);
      if (!plus.supported) continue;

      const area = decodeOpenLocationCode(plus.code);
      const latTol = plus.codeLength === 11 ? 0.00003 : 0.00013;
      const lngTol = plus.codeLength === 11 ? 0.00004 : 0.00013;
      expect(Math.abs(area.latitudeCenter - pt.lat)).toBeLessThanOrEqual(latTol);

      // Longitude 180 wraps to -180 in Open Location Code
      const normalizedLng = pt.lng === 180 ? -180 : pt.lng;
      expect(Math.abs(area.longitudeCenter - normalizedLng)).toBeLessThanOrEqual(
        lngTol
      );
    }
  });

  it("adapts precision to source coordinate precision and rejects invalid coordinates", () => {
    const coarse = generatePlusCodeFromCoordinates({
      lat: 37.42,
      lng: -122.08,
      latText: "37.42",
      lngText: "-122.08",
      source: "query_param",
    });
    expect(coarse.supported).toBe(true);
    if (coarse.supported) {
      expect(coarse.codeLength).toBe(10);
      expect(coarse.note).toContain("limited by source precision");
    }

    const fine = generatePlusCodeFromCoordinates({
      lat: 37.4220541,
      lng: -122.0853242,
      latText: "37.4220541",
      lngText: "-122.0853242",
      source: "data_pin",
    });
    expect(fine.supported).toBe(true);
    if (fine.supported) {
      expect(fine.codeLength).toBe(11);
    }

    const invalid = generatePlusCodeFromCoordinates({
      lat: 91,
      lng: 0,
      latText: "91",
      lngText: "0",
      source: "query_param",
    });
    expect(invalid.supported).toBe(false);

    // Independence check: Apple Maps generation works without Plus Code
    const searchOnlyApple = generateAppleMapsUrl({
      type: "search",
      verificationStatus: "accepted_unverified",
      placeVerificationNote: "test",
      query: "Coffee in Seattle",
      strippedTrackingParams: [],
    });
    expect(searchOnlyApple.supported).toBe(true);
  });
});
