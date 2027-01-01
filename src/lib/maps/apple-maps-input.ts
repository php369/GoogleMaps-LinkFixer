import { TRACKING_QUERY_PARAMS } from "./constants";
import { buildDestinationCoordinates, inspectCoordinatePair } from "./coordinates";
import { inspectMapsDestination } from "./destination";
import { normalizeHostname } from "./security";
import type {
  DestinationCoordinates,
  ExtractedDestination,
} from "./types";

const GOOGLE_MAPS_SEARCH_BASE = "https://www.google.com/maps/search/?api=1";
const GOOGLE_MAPS_DIR_BASE = "https://www.google.com/maps/dir/?api=1";

const GENERIC_PIN_LABELS = new Set<string>([
  "dropped pin",
  "marked location",
  "my location",
  "current location",
  "pinned location",
]);

const APPLE_TO_GOOGLE_TRAVEL_MODE: Record<
  string,
  "driving" | "walking" | "transit" | "bicycling"
> = {
  d: "driving",
  driving: "driving",
  car: "driving",
  w: "walking",
  walking: "walking",
  foot: "walking",
  r: "transit",
  transit: "transit",
  c: "bicycling",
  cycling: "bicycling",
  b: "bicycling",
  bicycling: "bicycling",
};

const APPLE_VERIFIED_NOTE =
  "Converted from an Apple Maps link with explicit destination details. Google Maps listings may differ from Apple Maps—not independently verified via Google Places API.";

const APPLE_UNVERIFIED_NOTE =
  "Converted from an Apple Maps place name, address, or search query without verified coordinates. Google Maps search results may differ from Apple Maps.";

export type AppleDestinationInspectionResult =
  | { ok: true; extracted: ExtractedDestination }
  | {
      ok: false;
      reason:
        | "invalid_coordinates"
        | "apple_place_id_only"
        | "viewport_only"
        | "missing_destination";
    };

function cleanParam(value: string | null): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function isGenericPinLabel(value?: string): boolean {
  if (!value) return true;
  return GENERIC_PIN_LABELS.has(value.trim().toLowerCase());
}

function normalizeGoogleTravelMode(
  rawMode?: string
): "driving" | "walking" | "transit" | "bicycling" | undefined {
  if (!rawMode) return undefined;
  return APPLE_TO_GOOGLE_TRAVEL_MODE[rawMode.trim().toLowerCase()];
}

function formatGooglePlaceQuery(
  placeName?: string,
  address?: string
): string | undefined {
  const name = placeName?.trim();
  const addr = address?.trim();
  if (name && addr) {
    if (addr.toLowerCase().startsWith(name.toLowerCase())) {
      return addr;
    }
    if (name.toLowerCase().includes(addr.toLowerCase())) {
      return name;
    }
    return `${name}, ${addr}`;
  }
  return name || addr || undefined;
}

/**
 * Inspects an Apple Maps HTTPS URL (Unified `/place`, `/search`, `/directions`
 * or Classic `/?ll=`, `/?sll=`, `/?q=`, `/?address=`, `/?daddr=`) and extracts
 * validated destination semantics without fabricating coordinates or converting
 * opaque Apple Place IDs.
 */
export function inspectAppleMapsDestinationDetailed(
  url: URL
): AppleDestinationInspectionResult {
  const params = url.searchParams;
  const lowerPath = url.pathname.toLowerCase().replace(/\/+$/, "") || "/";

  const coordinateParam = cleanParam(params.get("coordinate"));
  const llParam = cleanParam(params.get("ll"));
  const sllParam = cleanParam(params.get("sll"));
  const centerParam = cleanParam(params.get("center"));
  const nameParam = cleanParam(params.get("name"));
  const addressParam = cleanParam(params.get("address"));
  const queryParam = cleanParam(params.get("query"));
  const qParam = cleanParam(params.get("q"));
  const destinationParam = cleanParam(params.get("destination"));
  const daddrParam = cleanParam(params.get("daddr"));
  const sourceParam = cleanParam(params.get("source"));
  const saddrParam = cleanParam(params.get("saddr"));
  const modeParam = cleanParam(params.get("mode")) ?? cleanParam(params.get("dirflg"));
  const placeIdParam = cleanParam(params.get("place-id"));
  const auidParam = cleanParam(params.get("auid"));

  // Validate any supplied coordinate parameters upfront so out-of-range pairs always fail cleanly
  const coordCheck = inspectCoordinatePair(coordinateParam ?? null);
  const llCheck = inspectCoordinatePair(llParam ?? null);
  const sllCheck = inspectCoordinatePair(sllParam ?? null);
  const centerCheck = inspectCoordinatePair(centerParam ?? null);
  const queryCheck = inspectCoordinatePair(queryParam ?? null);
  const qCheck = inspectCoordinatePair(qParam ?? null);
  const destCoordCheck = inspectCoordinatePair(
    destinationParam ?? daddrParam ?? null
  );

  if (
    coordCheck.kind === "out_of_range" ||
    llCheck.kind === "out_of_range" ||
    sllCheck.kind === "out_of_range" ||
    centerCheck.kind === "out_of_range" ||
    queryCheck.kind === "out_of_range" ||
    qCheck.kind === "out_of_range" ||
    destCoordCheck.kind === "out_of_range"
  ) {
    return { ok: false, reason: "invalid_coordinates" };
  }

  // Viewport / search-center bias ONLY (never destination coordinates)
  let viewportCoordinates: DestinationCoordinates | undefined;
  if (centerCheck.kind === "valid") {
    viewportCoordinates = buildDestinationCoordinates(
      centerCheck.lat,
      centerCheck.lng,
      centerCheck.latText,
      centerCheck.lngText,
      "map_center"
    );
  } else if (sllCheck.kind === "valid") {
    viewportCoordinates = buildDestinationCoordinates(
      sllCheck.lat,
      sllCheck.lng,
      sllCheck.latText,
      sllCheck.lngText,
      "apple_sll"
    );
  }

  // 1. Directions: Unified `/directions` or Classic `/?daddr=...`
  const isDirections =
    lowerPath === "/directions" || Boolean(destinationParam || daddrParam);

  if (isDirections) {
    const dest = destinationParam ?? daddrParam;
    if (!dest) {
      return { ok: false, reason: "missing_destination" };
    }
    const origin = sourceParam ?? saddrParam;
    const travelMode = normalizeGoogleTravelMode(modeParam);
    const destCoords =
      destCoordCheck.kind === "valid"
        ? buildDestinationCoordinates(
            destCoordCheck.lat,
            destCoordCheck.lng,
            destCoordCheck.latText,
            destCoordCheck.lngText,
            "directions_endpoint"
          )
        : undefined;

    return {
      ok: true,
      extracted: {
        type: "directions",
        verificationStatus: "verified",
        placeVerificationNote: APPLE_VERIFIED_NOTE,
        coordinates: destCoords,
        viewportCoordinates,
        directions: {
          destination: dest,
          ...(origin ? { origin } : {}),
          ...(travelMode ? { travelMode } : {}),
        },
        strippedTrackingParams: [],
      },
    };
  }

  // 2. Unified `/place`
  if (lowerPath === "/place") {
    const explicitPinCoords =
      coordCheck.kind === "valid"
        ? buildDestinationCoordinates(
            coordCheck.lat,
            coordCheck.lng,
            coordCheck.latText,
            coordCheck.lngText,
            "apple_coordinate"
          )
        : llCheck.kind === "valid"
          ? buildDestinationCoordinates(
              llCheck.lat,
              llCheck.lng,
              llCheck.latText,
              llCheck.lngText,
              "ll_param"
            )
          : undefined;

    const cleanName =
      nameParam && !isGenericPinLabel(nameParam) ? nameParam : undefined;
    const cleanAddr = addressParam;

    if (explicitPinCoords) {
      if (cleanName || cleanAddr) {
        return {
          ok: true,
          extracted: {
            type: "place",
            verificationStatus: "verified",
            placeVerificationNote: APPLE_VERIFIED_NOTE,
            placeName: cleanName,
            address: cleanAddr,
            coordinates: explicitPinCoords,
            viewportCoordinates,
            strippedTrackingParams: [],
          },
        };
      }

      return {
        ok: true,
        extracted: {
          type: "coordinates",
          verificationStatus: "verified",
          placeVerificationNote: APPLE_VERIFIED_NOTE,
          coordinates: explicitPinCoords,
          viewportCoordinates,
          strippedTrackingParams: [],
        },
      };
    }

    if (cleanName || cleanAddr) {
      return {
        ok: true,
        extracted: {
          type: "place",
          verificationStatus: "accepted_unverified",
          placeVerificationNote: APPLE_UNVERIFIED_NOTE,
          placeName: cleanName,
          address: cleanAddr,
          viewportCoordinates,
          strippedTrackingParams: [],
        },
      };
    }

    if (placeIdParam || auidParam) {
      return { ok: false, reason: "apple_place_id_only" };
    }

    if (viewportCoordinates) {
      return { ok: false, reason: "viewport_only" };
    }

    return { ok: false, reason: "missing_destination" };
  }

  // 3. Unified `/search`
  if (lowerPath === "/search") {
    const searchQuery = queryParam ?? qParam;
    if (!searchQuery) {
      if (viewportCoordinates) {
        return { ok: false, reason: "viewport_only" };
      }
      return { ok: false, reason: "missing_destination" };
    }

    const searchCoord = inspectCoordinatePair(searchQuery);
    if (searchCoord.kind === "valid") {
      return {
        ok: true,
        extracted: {
          type: "coordinates",
          verificationStatus: "verified",
          placeVerificationNote: APPLE_VERIFIED_NOTE,
          coordinates: buildDestinationCoordinates(
            searchCoord.lat,
            searchCoord.lng,
            searchCoord.latText,
            searchCoord.lngText,
            "query_param"
          ),
          viewportCoordinates,
          query: searchQuery,
          strippedTrackingParams: [],
        },
      };
    }

    return {
      ok: true,
      extracted: {
        type: "search",
        verificationStatus: "accepted_unverified",
        placeVerificationNote: APPLE_UNVERIFIED_NOTE,
        query: searchQuery,
        viewportCoordinates,
        strippedTrackingParams: [],
      },
    };
  }

  // 4. Classic Apple Maps URLs (`https://maps.apple.com/?...`)
  // 4a. Explicit coordinate in `coordinate=` or `q=lat,lng`
  if (coordCheck.kind === "valid") {
    const cleanName =
      (nameParam && !isGenericPinLabel(nameParam) ? nameParam : undefined) ??
      (qParam && qCheck.kind === "not_coords" && !isGenericPinLabel(qParam)
        ? qParam
        : undefined);

    return {
      ok: true,
      extracted: {
        type: cleanName || addressParam ? "place" : "coordinates",
        verificationStatus: "verified",
        placeVerificationNote: APPLE_VERIFIED_NOTE,
        placeName: cleanName,
        address: addressParam,
        coordinates: buildDestinationCoordinates(
          coordCheck.lat,
          coordCheck.lng,
          coordCheck.latText,
          coordCheck.lngText,
          "apple_coordinate"
        ),
        viewportCoordinates,
        strippedTrackingParams: [],
      },
    };
  }

  if (qCheck.kind === "valid") {
    return {
      ok: true,
      extracted: {
        type: "coordinates",
        verificationStatus: "verified",
        placeVerificationNote: APPLE_VERIFIED_NOTE,
        coordinates: buildDestinationCoordinates(
          qCheck.lat,
          qCheck.lng,
          qCheck.latText,
          qCheck.lngText,
          "query_param"
        ),
        viewportCoordinates,
        query: qParam,
        strippedTrackingParams: [],
      },
    };
  }

  // 4b. Classic `ll=lat,lng` (in Apple Maps docs & iOS Share Sheet, `ll` is the pin coordinate;
  // `q` acts as the pin label and `address` provides the street address, whereas `sll` is search-center bias).
  if (llCheck.kind === "valid") {
    const pinCoords = buildDestinationCoordinates(
      llCheck.lat,
      llCheck.lng,
      llCheck.latText,
      llCheck.lngText,
      "ll_param"
    );
    const label =
      (nameParam && !isGenericPinLabel(nameParam) ? nameParam : undefined) ??
      (qParam && !isGenericPinLabel(qParam) ? qParam : undefined);

    if (label || addressParam) {
      return {
        ok: true,
        extracted: {
          type: "place",
          verificationStatus: "verified",
          placeVerificationNote: APPLE_VERIFIED_NOTE,
          placeName: label,
          address: addressParam,
          coordinates: pinCoords,
          viewportCoordinates,
          strippedTrackingParams: [],
        },
      };
    }

    return {
      ok: true,
      extracted: {
        type: "coordinates",
        verificationStatus: "verified",
        placeVerificationNote: APPLE_VERIFIED_NOTE,
        coordinates: pinCoords,
        viewportCoordinates,
        strippedTrackingParams: [],
      },
    };
  }

  // 4c. Classic `address=...` without coordinates
  if (addressParam) {
    const label =
      (nameParam && !isGenericPinLabel(nameParam) ? nameParam : undefined) ??
      (qParam && !isGenericPinLabel(qParam) ? qParam : undefined);

    return {
      ok: true,
      extracted: {
        type: "place",
        verificationStatus: "accepted_unverified",
        placeVerificationNote: APPLE_UNVERIFIED_NOTE,
        placeName: label,
        address: addressParam,
        viewportCoordinates,
        strippedTrackingParams: [],
      },
    };
  }

  // 4d. Classic `q=...` or `query=...` text search (with optional `sll=` / `center=` viewport bias)
  const textQuery = queryParam ?? qParam;
  if (textQuery && !isGenericPinLabel(textQuery)) {
    return {
      ok: true,
      extracted: {
        type: "search",
        verificationStatus: "accepted_unverified",
        placeVerificationNote: APPLE_UNVERIFIED_NOTE,
        query: textQuery,
        viewportCoordinates,
        strippedTrackingParams: [],
      },
    };
  }

  if (placeIdParam || auidParam) {
    return { ok: false, reason: "apple_place_id_only" };
  }

  if (viewportCoordinates) {
    return { ok: false, reason: "viewport_only" };
  }

  return { ok: false, reason: "missing_destination" };
}

export function inspectAppleMapsDestination(
  url: URL
): ExtractedDestination | null {
  const res = inspectAppleMapsDestinationDetailed(url);
  return res.ok ? res.extracted : null;
}

/**
 * Generates an official Google Maps URLs v1 link from an inspected Apple Maps
 * destination. Drops an exact coordinate pin whenever verified coordinates are
 * available, preserves directions & travel mode, and falls back to a clean
 * Google Maps search URL for name/address/query-only links.
 */
export function buildGoogleMapsUrlFromAppleDestination(
  extracted: ExtractedDestination
): string | null {
  // 1. Directions
  if (extracted.type === "directions") {
    const dest =
      extracted.directions?.destination?.trim() ||
      (extracted.coordinates
        ? `${extracted.coordinates.latText},${extracted.coordinates.lngText}`
        : undefined);
    if (!dest) return null;

    const parts: string[] = [`destination=${encodeURIComponent(dest)}`];
    const origin = extracted.directions?.origin?.trim();
    if (origin) {
      parts.push(`origin=${encodeURIComponent(origin)}`);
    }
    const mode = normalizeGoogleTravelMode(extracted.directions?.travelMode);
    if (mode) {
      parts.push(`travelmode=${encodeURIComponent(mode)}`);
    }
    return `${GOOGLE_MAPS_DIR_BASE}&${parts.join("&")}`;
  }

  // 2. Verified destination coordinates -> exact pin on Google Maps
  if (extracted.coordinates) {
    const coordStr = `${extracted.coordinates.latText},${extracted.coordinates.lngText}`;
    return `${GOOGLE_MAPS_SEARCH_BASE}&query=${encodeURIComponent(coordStr)}`;
  }

  // 3. Place name / address without coordinates
  const placeQuery = formatGooglePlaceQuery(
    extracted.placeName,
    extracted.address
  );
  if (placeQuery) {
    return `${GOOGLE_MAPS_SEARCH_BASE}&query=${encodeURIComponent(placeQuery)}`;
  }

  // 4. Text search query
  const searchQuery = extracted.query?.trim();
  if (searchQuery) {
    return `${GOOGLE_MAPS_SEARCH_BASE}&query=${encodeURIComponent(searchQuery)}`;
  }

  return null;
}

/**
 * Cleans tracking parameters from the preserved Apple Maps source URL.
 */
export function cleanAppleMapsSourceUrl(url: URL): {
  cleanedUrl: string;
  strippedTrackingParams: string[];
} {
  const cleanUrl = new URL(url.toString());
  const stripped: string[] = [];
  const keysToDelete: string[] = [];

  for (const key of cleanUrl.searchParams.keys()) {
    const lowerKey = key.toLowerCase();
    if (TRACKING_QUERY_PARAMS.has(lowerKey) || lowerKey.startsWith("utm_")) {
      keysToDelete.push(key);
    }
  }

  for (const key of keysToDelete) {
    cleanUrl.searchParams.delete(key);
    stripped.push(key);
  }

  if (cleanUrl.hash === "#") {
    cleanUrl.hash = "";
  }

  return {
    cleanedUrl: cleanUrl.toString(),
    strippedTrackingParams: Array.from(new Set(stripped)),
  };
}

/**
 * Final structural verification for Google Maps URLs generated from Apple Maps inputs.
 */
export function verifyConvertedGoogleMapsOutput(
  directUrlString: string,
  extracted: ExtractedDestination
): boolean {
  let parsed: URL;
  try {
    parsed = new URL(directUrlString);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:") return false;
  if (parsed.username !== "" || parsed.password !== "") return false;

  const host = normalizeHostname(parsed.hostname);
  if (host !== "www.google.com") return false;

  const reExtracted = inspectMapsDestination(parsed);
  if (!reExtracted) return false;

  if (extracted.type === "directions") {
    return reExtracted.type === "directions";
  }

  if (extracted.coordinates) {
    return reExtracted.type === "coordinates" && Boolean(reExtracted.coordinates);
  }

  return reExtracted.type === "search" || reExtracted.type === "place";
}
