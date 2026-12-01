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

  it("never classifies center= or map_action=map as verified destination coordinates", async () => {
    const mapActionUrl = await resolveGoogleMapsLink(
      "https://www.google.com/maps/?api=1&map_action=map&center=37.7749,-122.4194&zoom=15"
    );
    expect(mapActionUrl.success).toBe(true);
    if (mapActionUrl.success) {
      expect(mapActionUrl.verificationStatus).toBe("accepted_unverified");
      expect(mapActionUrl.extracted.coordinates).toBeUndefined();
      expect(mapActionUrl.extracted.viewportCoordinates).toEqual({
        lat: 37.7749,
        lng: -122.4194,
        latText: "37.7749",
        lngText: "-122.4194",
        source: "map_center",
        zoom: 15,
      });
      expect(mapActionUrl.plusCode.supported).toBe(false);
      expect(mapActionUrl.appleMaps.supported).toBe(false);
    }

    const searchWithCenter = await resolveGoogleMapsLink(
      "https://www.google.com/maps/search/ramen?center=35.6762,139.6503"
    );
    expect(searchWithCenter.success).toBe(true);
    if (searchWithCenter.success) {
      expect(searchWithCenter.extracted.coordinates).toBeUndefined();
      expect(searchWithCenter.extracted.viewportCoordinates?.source).toBe("map_center");
      expect(searchWithCenter.plusCode.supported).toBe(false);
      expect(searchWithCenter.appleMaps.supported).toBe(true);
      if (searchWithCenter.appleMaps.supported) {
        expect(searchWithCenter.appleMaps.kind).toBe("search");
        expect(searchWithCenter.appleMaps.url).toBe(
          "https://maps.apple.com/search?query=ramen&center=35.6762%2C139.6503"
        );
      }
    }
  });

  it("treats ll= as viewport bias when search or place destination exists", async () => {
    const legacySearchWithLl = await resolveGoogleMapsLink(
      "https://maps.google.com/?q=Coffee&ll=37.7749,-122.4194"
    );
    expect(legacySearchWithLl.success).toBe(true);
    if (legacySearchWithLl.success) {
      expect(legacySearchWithLl.destinationType).toBe("search");
      expect(legacySearchWithLl.verificationStatus).toBe("accepted_unverified");
      expect(legacySearchWithLl.extracted.query).toBe("Coffee");
      expect(legacySearchWithLl.extracted.coordinates).toBeUndefined();
      expect(legacySearchWithLl.extracted.viewportCoordinates).toEqual({
        lat: 37.7749,
        lng: -122.4194,
        latText: "37.7749",
        lngText: "-122.4194",
        source: "ll_param",
      });
      expect(legacySearchWithLl.plusCode.supported).toBe(false);
      expect(legacySearchWithLl.appleMaps.supported).toBe(true);
      if (legacySearchWithLl.appleMaps.supported) {
        expect(legacySearchWithLl.appleMaps.kind).toBe("search");
        expect(legacySearchWithLl.appleMaps.url).toBe(
          "https://maps.apple.com/search?query=Coffee&center=37.7749%2C-122.4194"
        );
      }
    }

    const pathSearchWithLl = await resolveGoogleMapsLink(
      "https://www.google.com/maps/search/coffee?ll=37.7749,-122.4194"
    );
    expect(pathSearchWithLl.success).toBe(true);
    if (pathSearchWithLl.success) {
      expect(pathSearchWithLl.destinationType).toBe("search");
      expect(pathSearchWithLl.extracted.query).toBe("coffee");
      expect(pathSearchWithLl.extracted.coordinates).toBeUndefined();
      expect(pathSearchWithLl.extracted.viewportCoordinates?.source).toBe("ll_param");
      expect(pathSearchWithLl.plusCode.supported).toBe(false);
      expect(pathSearchWithLl.appleMaps.supported).toBe(true);
      if (pathSearchWithLl.appleMaps.supported) {
        expect(pathSearchWithLl.appleMaps.kind).toBe("search");
        expect(pathSearchWithLl.appleMaps.url).toBe(
          "https://maps.apple.com/search?query=coffee&center=37.7749%2C-122.4194"
        );
      }
    }
  });

  it("parses decimal coordinates in /maps/place/ paths and rejects invalid ones", async () => {
    const validDecimalPlaces = [
      { url: "https://www.google.com/maps/place/37.422,-122.084", lat: 37.422, lng: -122.084 },
      { url: "https://www.google.com/maps/place/-33.8688,151.2093", lat: -33.8688, lng: 151.2093 },
      { url: "https://www.google.com/maps/place/0,0", lat: 0, lng: 0 },
      { url: "https://www.google.com/maps/place/90,-180", lat: 90, lng: -180 },
    ];

    for (const tc of validDecimalPlaces) {
      const res = await resolveGoogleMapsLink(tc.url);
      expect(res.success).toBe(true);
      if (!res.success) continue;
      expect(res.destinationType).toBe("coordinates");
      expect(res.verificationStatus).toBe("verified");
      expect(res.extracted.coordinates?.source).toBe("decimal_path");
      expect(res.extracted.coordinates?.lat).toBe(tc.lat);
      expect(res.extracted.coordinates?.lng).toBe(tc.lng);
      expect(res.appleMaps.supported).toBe(true);
      if (res.appleMaps.supported) {
        expect(res.appleMaps.kind).toBe("place");
        expect(res.appleMaps.url).toContain("https://maps.apple.com/place?coordinate=");
      }
      expect(res.plusCode.supported).toBe(true);
    }

    const invalidDecimalPlaces = [
      "https://www.google.com/maps/place/95.0,10.0",
      "https://www.google.com/maps/place/10.0,-185.0",
    ];
    for (const badUrl of invalidDecimalPlaces) {
      const res = await resolveGoogleMapsLink(badUrl);
      expect(res.success).toBe(false);
    }

    // Ordinary addresses must NOT be parsed as decimal coordinate pairs
    const normalAddress = await resolveGoogleMapsLink(
      "https://www.google.com/maps/place/123+Main+St,+Seattle"
    );
    expect(normalAddress.success).toBe(true);
    if (normalAddress.success) {
      expect(normalAddress.destinationType).toBe("place");
      expect(normalAddress.extracted.coordinates).toBeUndefined();
      expect(normalAddress.extracted.address).toBe("123 Main St, Seattle");
    }
  });

  it("enforces directions endpoint precedence, percent-encoded data paths, and multi-pin ambiguity handling", async () => {
    // Explicit destination= coordinates take precedence over an origin/waypoint !3d!4d in data=
    const explicitEndpointWins = await resolveGoogleMapsLink(
      "https://www.google.com/maps/dir/?api=1&origin=37.7749,-122.4194&destination=34.0522,-118.2437&data=!4m6!4m5!1m3!2m2!1d-122.4194!2d37.7749!3d37.7749!4d-122.4194"
    );
    expect(explicitEndpointWins.success).toBe(true);
    if (explicitEndpointWins.success) {
      expect(explicitEndpointWins.destinationType).toBe("directions");
      expect(explicitEndpointWins.extracted.coordinates?.source).toBe("directions_endpoint");
      expect(explicitEndpointWins.extracted.coordinates?.lat).toBe(34.0522);
      expect(explicitEndpointWins.extracted.coordinates?.lng).toBe(-118.2437);
      expect(explicitEndpointWins.plusCode.supported).toBe(true);
      if (explicitEndpointWins.plusCode.supported) {
        expect(explicitEndpointWins.plusCode.code).toBe(
          encodeOpenLocationCode(34.0522, -118.2437, 10)
        );
      }
    }

    // Route with origin !3d!4d pin in data= and text destination must preserve route text and avoid false pin
    const originPinNotDestination = await resolveGoogleMapsLink(
      "https://www.google.com/maps/dir/37.7749,-122.4194/Portland,+OR/data=!4m8!4m7!1m4!1s0x1:0x2!3d37.7749!4d-122.4194!1m0"
    );
    expect(originPinNotDestination.success).toBe(true);
    if (originPinNotDestination.success) {
      expect(originPinNotDestination.extracted.directions?.destination).toBe("Portland, OR");
      expect(originPinNotDestination.extracted.coordinates).toBeUndefined();
      expect(originPinNotDestination.plusCode.supported).toBe(false);
      expect(originPinNotDestination.appleMaps.supported).toBe(true);
      if (originPinNotDestination.appleMaps.supported) {
        expect(originPinNotDestination.appleMaps.kind).toBe("directions");
        expect(originPinNotDestination.appleMaps.url).toContain("destination=Portland%2C%20OR");
      }
    }

    // Multi-pin !3d!4d data= blob must NOT fabricate a destination by blindly taking the first match
    const multiPinAmbiguous = await resolveGoogleMapsLink(
      "https://www.google.com/maps/place/Route+Stop/data=!4m8!1m3!3d37.7749!4d-122.4194!1m3!3d34.0522!4d-118.2437"
    );
    expect(multiPinAmbiguous.success).toBe(true);
    if (multiPinAmbiguous.success) {
      expect(multiPinAmbiguous.extracted.coordinates).toBeUndefined();
      expect(multiPinAmbiguous.plusCode.supported).toBe(false);
    }

    // Percent-encoded /data=... path segment for single-destination place works cleanly
    const encodedDataPath = await resolveGoogleMapsLink(
      "https://www.google.com/maps/place/Louvre+Museum/%4048.8606111%2C2.337644%2C17z/data=%213m1%214b1%214m6%213m5%211s0x47e671d877937b0f%3A0xb975fcfa192f84d4%218m2%213d48.8606111%214d2.337644"
    );
    expect(encodedDataPath.success).toBe(true);
    if (encodedDataPath.success) {
      expect(encodedDataPath.extracted.coordinates?.source).toBe("data_pin");
      expect(encodedDataPath.extracted.coordinates?.lat).toBe(48.8606111);
      expect(encodedDataPath.extracted.coordinates?.lng).toBe(2.337644);
      expect(encodedDataPath.plusCode.supported).toBe(true);
    }
  });

  it("preserves DMS arcsecond precision metadata when formatted decimal has trailing zeros", async () => {
    const exactDmsTenths = await resolveGoogleMapsLink(
      "https://www.google.com/maps/place/37%C2%B000'00.0%22N+122%C2%B000'00.0%22W"
    );
    expect(exactDmsTenths.success).toBe(true);
    if (exactDmsTenths.success) {
      expect(exactDmsTenths.extracted.coordinates?.latText).toBe("37");
      expect(exactDmsTenths.extracted.coordinates?.precisionDecimals).toBe(4);
      expect(exactDmsTenths.extracted.coordinates?.precisionLabel).toContain("0.1\"");
      expect(exactDmsTenths.plusCode.supported).toBe(true);
      if (exactDmsTenths.plusCode.supported) {
        expect(exactDmsTenths.plusCode.codeLength).toBe(10);
        expect(exactDmsTenths.plusCode.note).toContain("DMS 0.1\"");
        expect(exactDmsTenths.plusCode.note).not.toContain("0 decimal place");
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

  it("Test J: standalone ll= preserves exact coordinate representation without claiming a verified named place", async () => {
    const standaloneLl = await resolveGoogleMapsLink(
      "https://maps.google.com/?ll=37.7749,-122.4194"
    );
    expect(standaloneLl.success).toBe(true);
    if (!standaloneLl.success) return;

    expect(standaloneLl.destinationType).toBe("coordinates");
    expect(standaloneLl.extracted.placeName).toBeUndefined();
    expect(standaloneLl.extracted.address).toBeUndefined();
    expect(standaloneLl.extracted.coordinates).toEqual({
      lat: 37.7749,
      lng: -122.4194,
      latText: "37.7749",
      lngText: "-122.4194",
      source: "ll_param",
    });
    expect(standaloneLl.extracted.viewportCoordinates).toBeUndefined();

    expect(standaloneLl.appleMaps.supported).toBe(true);
    if (standaloneLl.appleMaps.supported) {
      expect(standaloneLl.appleMaps.kind).toBe("place");
      expect(standaloneLl.appleMaps.url).toBe(
        "https://maps.apple.com/place?coordinate=37.7749%2C-122.4194"
      );
      expect(standaloneLl.appleMaps.url).not.toContain("name=");
      expect(standaloneLl.appleMaps.note).toContain("no named business");
    }

    expect(standaloneLl.plusCode.supported).toBe(true);
    if (standaloneLl.plusCode.supported) {
      expect(standaloneLl.plusCode.code).toBe("849VQHFJ+X6");
      expect(standaloneLl.plusCode.codeLength).toBe(10);
      expect(standaloneLl.plusCode.note).toContain("not a verified business");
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
