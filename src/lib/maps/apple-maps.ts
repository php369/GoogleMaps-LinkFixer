import type { AppleMapsGenerationResult, ExtractedDestination } from "./types";

const APPLE_MAPS_BASE = "https://maps.apple.com";

const TRAVEL_MODE_MAP: Record<string, "driving" | "walking" | "transit" | "cycling"> = {
  driving: "driving",
  d: "driving",
  car: "driving",
  walking: "walking",
  w: "walking",
  foot: "walking",
  transit: "transit",
  r: "transit",
  bicycling: "cycling",
  b: "cycling",
  cycling: "cycling",
};

function encodeQueryParams(entries: Array<[string, string | undefined]>): string {
  const parts: string[] = [];
  for (const [key, value] of entries) {
    if (value === undefined || value.trim() === "") continue;
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(value.trim())}`);
  }
  return parts.join("&");
}

function normalizeAppleTravelMode(
  rawMode?: string
): "driving" | "walking" | "transit" | "cycling" | undefined {
  if (!rawMode) return undefined;
  return TRAVEL_MODE_MAP[rawMode.trim().toLowerCase()];
}

/**
 * Generates an Apple Unified Maps URL (HTTPS) from validated Google Maps
 * destination data without fabricating missing fields or treating Google
 * Place IDs as Apple Place IDs.
 *
 * Reference: https://developer.apple.com/documentation/mapkit/adopting-unified-maps-urls
 */
export function generateAppleMapsUrl(
  extracted: ExtractedDestination
): AppleMapsGenerationResult {
  const coords = extracted.coordinates;
  const viewport = extracted.viewportCoordinates;
  const placeName = extracted.placeName?.trim();
  const address = extracted.address?.trim();
  const query = extracted.query?.trim();

  // 1. Directions destinations
  if (extracted.type === "directions") {
    const dest =
      extracted.directions?.destination?.trim() ||
      (coords ? `${coords.latText},${coords.lngText}` : undefined);

    if (!dest) {
      return {
        supported: false,
        reason:
          "This directions link has no destination yet, so an Apple Maps route URL cannot be generated.",
      };
    }

    const origin = extracted.directions?.origin?.trim();
    const mode = normalizeAppleTravelMode(extracted.directions?.travelMode);
    const qs = encodeQueryParams([
      ["destination", dest],
      ["source", origin],
      ["mode", mode],
    ]);

    return {
      supported: true,
      url: `${APPLE_MAPS_BASE}/directions?${qs}`,
      kind: "directions",
      note: "Opens directions in Apple Maps; route details or availability may differ from Google Maps.",
    };
  }

  // 2. Reliable coordinates available (Case A: coordinates only, or Case B: place name/address + coordinates)
  if (coords) {
    const coordStr = `${coords.latText},${coords.lngText}`;
    const qs = encodeQueryParams([
      ["coordinate", coordStr],
      ["name", placeName],
      ["address", address],
    ]);

    return {
      supported: true,
      url: `${APPLE_MAPS_BASE}/place?${qs}`,
      kind: "place",
      note: placeName
        ? "Uses extracted coordinates and name; Apple Maps may display a different listing or presentation than Google Maps."
        : "Places a coordinate pin in Apple Maps from the supplied coordinates—no named business or building is verified.",
    };
  }

  // 3. Place name and/or address without destination coordinates (Case B fallback via /search)
  if (placeName || address) {
    const searchLabel =
      placeName && address
        ? `${placeName}, ${address}`
        : (placeName ?? address)!;
    const centerBias = viewport
      ? `${viewport.latText},${viewport.lngText}`
      : undefined;
    const qs = encodeQueryParams([
      ["query", searchLabel],
      ["center", centerBias],
    ]);

    return {
      supported: true,
      url: `${APPLE_MAPS_BASE}/search?${qs}`,
      kind: "search",
      note: "Searches Apple Maps without verified coordinates; listings and results may differ from Google Maps.",
    };
  }

  // 4. Search queries (Case C)
  if (extracted.type === "search" && query) {
    const centerBias = viewport
      ? `${viewport.latText},${viewport.lngText}`
      : undefined;
    const qs = encodeQueryParams([
      ["query", query],
      ["center", centerBias],
    ]);

    return {
      supported: true,
      url: `${APPLE_MAPS_BASE}/search?${qs}`,
      kind: "search",
      note: "Preserves the search query for Apple Maps; search results may differ from Google Maps.",
    };
  }

  // 5. Google Place ID only / Shortlist / Placelist / Incomplete / Other unconvertible formats (Cases D & E)
  if (extracted.placeIds && extracted.placeIds.length > 0) {
    return {
      supported: false,
      reason:
        "Google Maps Place ID shortlists cannot be converted automatically because Google Place IDs and Apple Place IDs are not interchangeable.",
    };
  }

  if (extracted.placeId || extracted.ftid || extracted.cid) {
    return {
      supported: false,
      reason:
        "Only a Google-specific Place or Feature ID is present in this URL without coordinates, name, or address. Google Place IDs are not compatible with Apple Maps.",
    };
  }

  if (extracted.verificationStatus === "incomplete") {
    return {
      supported: false,
      reason:
        "This Google Maps URL is incomplete and does not contain enough destination details to build an Apple Maps link.",
    };
  }

  return {
    supported: false,
    reason:
      "No usable coordinates, place name, address, or search query could be extracted for Apple Maps.",
  };
}
