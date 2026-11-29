import { TRACKING_QUERY_PARAMS } from "./constants";
import { normalizeHostname } from "./security";
import type {
  DestinationType,
  DestinationVerificationStatus,
  ExtractedDestination,
} from "./types";

const PLACE_VERIFICATION_NOTE =
  "URL destination structure verified. Real-world place existence is not independently verified without Google Places API access.";

const PARTIAL_VERIFICATION_NOTE =
  "Valid Google Maps URL structure detected, but destination details are partial or ambiguous. Original destination preserved without alteration.";

const COORD_PAIR_REGEX = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/;
const LOC_COORD_PAIR_REGEX = /^loc:(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/i;
const PATH_AT_COORDS_REGEX =
  /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:,(\d+(?:\.\d+)?)([zm]))?/;
const DATA_COORDS_REGEX = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/;
const DMS_PLACE_REGEX =
  /^\d{1,3}°\d{1,2}'[\d.]+"[NS][\s+]+\d{1,3}°\d{1,2}'[\d.]+"[EW]$/i;
const PLACE_ID_TOKEN_REGEX = /^[A-Za-z0-9_-]{10,}$/;
const DATA_PLACE_ID_REGEX = /!1s(ChIJ[A-Za-z0-9_-]+)/;
const DATA_FTID_REGEX = /!1s(0x[0-9a-fA-F]+:0x[0-9a-fA-F]+)/;

export function isValidLatitude(lat: number): boolean {
  return Number.isFinite(lat) && lat >= -90 && lat <= 90;
}

export function isValidLongitude(lng: number): boolean {
  return Number.isFinite(lng) && lng >= -180 && lng <= 180;
}

function parseCoordinatePair(
  raw: string | null
): { lat: number; lng: number } | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  const match =
    COORD_PAIR_REGEX.exec(trimmed) ?? LOC_COORD_PAIR_REGEX.exec(trimmed);
  if (!match) return undefined;

  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!isValidLatitude(lat) || !isValidLongitude(lng)) {
    return undefined;
  }
  return { lat, lng };
}

function extractCoordinatesFromPathOrData(
  url: URL
): { lat: number; lng: number; zoom?: number; isPinned: boolean } | undefined {
  const dataParam = url.searchParams.get("data");
  if (dataParam) {
    const dataMatch = DATA_COORDS_REGEX.exec(dataParam);
    if (dataMatch) {
      const lat = Number(dataMatch[1]);
      const lng = Number(dataMatch[2]);
      if (isValidLatitude(lat) && isValidLongitude(lng)) {
        return { lat, lng, isPinned: true };
      }
    }
  }

  const atMatch = PATH_AT_COORDS_REGEX.exec(url.pathname);
  if (atMatch) {
    const lat = Number(atMatch[1]);
    const lng = Number(atMatch[2]);
    if (isValidLatitude(lat) && isValidLongitude(lng)) {
      const zoomVal = atMatch[3] ? Number(atMatch[3]) : undefined;
      return {
        lat,
        lng,
        zoom: zoomVal !== undefined && Number.isFinite(zoomVal) ? zoomVal : undefined,
        isPinned: false,
      };
    }
  }

  return undefined;
}

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment.replace(/\+/g, " ")).trim();
  } catch {
    return segment.trim();
  }
}

/**
 * Stages 7 & 8: Validates that a Google Maps URL contains a genuine destination
 * (not merely a blank Maps homepage or locale-only URL) and extracts structured semantics.
 */
export function inspectMapsDestination(url: URL): ExtractedDestination | null {
  const hostname = normalizeHostname(url.hostname);
  if (
    hostname !== "google.com" &&
    hostname !== "www.google.com" &&
    hostname !== "maps.google.com"
  ) {
    return null;
  }

  const pathname = url.pathname;
  const lowerPath = pathname.toLowerCase();
  const params = url.searchParams;

  // Extract identifiers that may appear across multiple URL styles
  const queryPlaceId =
    params.get("query_place_id") ?? params.get("place_id") ?? undefined;
  const validPlaceIdParam =
    queryPlaceId && PLACE_ID_TOKEN_REGEX.test(queryPlaceId)
      ? queryPlaceId
      : undefined;

  const dataParam = params.get("data") ?? "";
  const dataPlaceIdMatch = DATA_PLACE_ID_REGEX.exec(dataParam);
  const dataFtidMatch = DATA_FTID_REGEX.exec(dataParam);

  const cidParam = params.get("cid");
  const validCid = cidParam && /^\d+$/.test(cidParam) ? cidParam : undefined;
  const ftidParam = params.get("ftid");
  const validFtid =
    ftidParam && /^0x[0-9a-fA-F]+:0x[0-9a-fA-F]+$/.test(ftidParam)
      ? ftidParam
      : dataFtidMatch?.[1];

  const placeId = validPlaceIdParam ?? dataPlaceIdMatch?.[1];
  const pathOrDataCoords = extractCoordinatesFromPathOrData(url);
  const qParam = params.get("q");
  const queryParam = params.get("query");
  const llParam = params.get("ll") ?? params.get("center");
  const qCoords = parseCoordinatePair(qParam);
  const queryCoords = parseCoordinatePair(queryParam);
  const llCoords = parseCoordinatePair(llParam);

  const coordinates =
    pathOrDataCoords !== undefined
      ? {
          lat: pathOrDataCoords.lat,
          lng: pathOrDataCoords.lng,
          zoom: pathOrDataCoords.zoom,
        }
      : qCoords ?? queryCoords ?? llCoords;

  // 1. Directions URLs (/maps/dir/... or saddr/daddr or origin/destination)
  const originParam = params.get("origin") ?? params.get("saddr") ?? undefined;
  const destParam =
    params.get("destination") ?? params.get("daddr") ?? undefined;
  const travelMode =
    params.get("travelmode") ?? params.get("dirflg") ?? undefined;

  if (lowerPath === "/maps/dir" || lowerPath.startsWith("/maps/dir/")) {
    const rest = pathname.slice("/maps/dir".length).replace(/^\/+/, "");
    const rawSegments = rest
      .split("/")
      .filter((s) => s.length > 0 && !s.startsWith("@") && !s.startsWith("data="));

    const pathOrigin =
      rawSegments.length >= 2 ? safeDecode(rawSegments[0]!) : undefined;
    const pathDest =
      rawSegments.length >= 2
        ? safeDecode(rawSegments[1]!)
        : rawSegments.length === 1
          ? safeDecode(rawSegments[0]!)
          : undefined;

    const origin = originParam ?? pathOrigin;
    const destination = destParam ?? pathDest;

    if (!destination && !origin && !coordinates) {
      return null;
    }

    const status: DestinationVerificationStatus = destination
      ? "verified"
      : "partial";

    return {
      type: "directions",
      verificationStatus: status,
      placeVerificationNote:
        status === "verified"
          ? PLACE_VERIFICATION_NOTE
          : PARTIAL_VERIFICATION_NOTE,
      placeId,
      cid: validCid,
      coordinates,
      directions: {
        origin,
        destination,
        travelMode,
      },
      strippedTrackingParams: [],
    };
  }

  if (destParam || (originParam && destParam)) {
    return {
      type: "directions",
      verificationStatus: destParam ? "verified" : "partial",
      placeVerificationNote: destParam
        ? PLACE_VERIFICATION_NOTE
        : PARTIAL_VERIFICATION_NOTE,
      placeId,
      cid: validCid,
      coordinates,
      directions: {
        origin: originParam,
        destination: destParam,
        travelMode,
      },
      strippedTrackingParams: [],
    };
  }

  // 2. Street View / Panorama / My Maps / Other explicit Maps modes
  const mapAction = params.get("map_action");
  const pano = params.get("pano");
  const viewpoint = parseCoordinatePair(params.get("viewpoint"));
  const mid = params.get("mid");

  if (mapAction === "pano" || pano || viewpoint) {
    const panoCoords = viewpoint ?? coordinates;
    if (!pano && !panoCoords) return null;
    return {
      type: "other",
      verificationStatus: pano || panoCoords ? "verified" : "partial",
      placeVerificationNote: PLACE_VERIFICATION_NOTE,
      coordinates: panoCoords,
      strippedTrackingParams: [],
    };
  }

  if (lowerPath.startsWith("/maps/d/") && mid) {
    return {
      type: "other",
      verificationStatus: "verified",
      placeVerificationNote: PLACE_VERIFICATION_NOTE,
      strippedTrackingParams: [],
    };
  }

  // 3. Place URLs (/maps/place/... or place_id / query_place_id / cid / ftid)
  if (lowerPath === "/maps/place" || lowerPath.startsWith("/maps/place/")) {
    const rest = pathname.slice("/maps/place".length).replace(/^\/+/, "");
    const firstSegment = rest.split("/")[0] ?? "";
    const decodedSegment =
      firstSegment && !firstSegment.startsWith("@") && !firstSegment.startsWith("data=")
        ? safeDecode(firstSegment)
        : undefined;

    // Dropped pin encoded as DMS coordinates inside /maps/place/37°46'29.6"N+122°25'09.8"W/
    if (decodedSegment && DMS_PLACE_REGEX.test(decodedSegment)) {
      return {
        type: "coordinates",
        verificationStatus: "verified",
        placeVerificationNote: PLACE_VERIFICATION_NOTE,
        coordinates,
        query: decodedSegment,
        strippedTrackingParams: [],
      };
    }

    if (!decodedSegment && !placeId && !validCid && !validFtid && !coordinates) {
      return null;
    }

    const isAmbiguous = !decodedSegment && !placeId && !validCid && !validFtid;
    return {
      type: "place",
      verificationStatus: isAmbiguous ? "partial" : "verified",
      placeVerificationNote: isAmbiguous
        ? PARTIAL_VERIFICATION_NOTE
        : PLACE_VERIFICATION_NOTE,
      placeId,
      cid: validCid,
      placeName: decodedSegment,
      coordinates,
      strippedTrackingParams: [],
    };
  }

  if (placeId || validCid || validFtid) {
    const label = queryParam ?? qParam ?? undefined;
    return {
      type: "place",
      verificationStatus: "verified",
      placeVerificationNote: PLACE_VERIFICATION_NOTE,
      placeId,
      cid: validCid,
      placeName: label && !parseCoordinatePair(label) ? label : undefined,
      coordinates,
      strippedTrackingParams: [],
    };
  }

  // 4. Search URLs (/maps/search/... or q=/query= non-coordinate text)
  if (lowerPath === "/maps/search" || lowerPath.startsWith("/maps/search/")) {
    const rest = pathname.slice("/maps/search".length).replace(/^\/+/, "");
    const firstSegment = rest.split("/")[0] ?? "";
    const pathQuery =
      firstSegment && !firstSegment.startsWith("@") && !firstSegment.startsWith("data=")
        ? safeDecode(firstSegment)
        : undefined;

    const searchQuery = queryParam ?? qParam ?? pathQuery;
    if (!searchQuery && !coordinates) {
      return null;
    }

    if (searchQuery && parseCoordinatePair(searchQuery)) {
      return {
        type: "coordinates",
        verificationStatus: "verified",
        placeVerificationNote: PLACE_VERIFICATION_NOTE,
        coordinates: parseCoordinatePair(searchQuery),
        query: searchQuery,
        strippedTrackingParams: [],
      };
    }

    return {
      type: "search",
      verificationStatus: searchQuery ? "verified" : "partial",
      placeVerificationNote: searchQuery
        ? PLACE_VERIFICATION_NOTE
        : PARTIAL_VERIFICATION_NOTE,
      query: searchQuery,
      coordinates,
      strippedTrackingParams: [],
    };
  }

  // 5. Coordinate / Dropped Pin URLs (q=lat,lng, ll=lat,lng, or /maps/@lat,lng,zoom)
  if (qCoords || queryCoords) {
    return {
      type: "coordinates",
      verificationStatus: "verified",
      placeVerificationNote: PLACE_VERIFICATION_NOTE,
      coordinates: qCoords ?? queryCoords,
      query: qParam ?? queryParam ?? undefined,
      strippedTrackingParams: [],
    };
  }

  const textQuery = queryParam ?? qParam;
  if (textQuery && textQuery.trim().length > 0) {
    return {
      type: "search",
      verificationStatus: "verified",
      placeVerificationNote: PLACE_VERIFICATION_NOTE,
      query: textQuery.trim(),
      coordinates,
      strippedTrackingParams: [],
    };
  }

  if (llCoords) {
    return {
      type: "coordinates",
      verificationStatus: "verified",
      placeVerificationNote: PLACE_VERIFICATION_NOTE,
      coordinates: llCoords,
      strippedTrackingParams: [],
    };
  }

  if (pathOrDataCoords) {
    // A bare /maps/@lat,lng,zoom URL without a pin or query is structurally valid
    // but slightly ambiguous (viewport only unless !3d!4d pin data is present).
    const status: DestinationVerificationStatus = pathOrDataCoords.isPinned
      ? "verified"
      : "partial";
    return {
      type: "coordinates",
      verificationStatus: status,
      placeVerificationNote:
        status === "verified"
          ? PLACE_VERIFICATION_NOTE
          : PARTIAL_VERIFICATION_NOTE,
      coordinates: {
        lat: pathOrDataCoords.lat,
        lng: pathOrDataCoords.lng,
        zoom: pathOrDataCoords.zoom,
      },
      strippedTrackingParams: [],
    };
  }

  // Generic /maps or /maps?hl=en with no destination indicators at all
  return null;
}

/**
 * Stage 9: Generates a clean, direct, shareable Google Maps URL without losing
 * any destination semantics (Place IDs, coordinates, directions, search queries, or data tokens).
 */
export function buildDirectMapsUrl(
  resolvedUrl: URL,
  extracted: ExtractedDestination
): { directUrl: string; strippedTrackingParams: string[] } {
  const cleanUrl = new URL(resolvedUrl.toString());
  const normalizedHost = normalizeHostname(cleanUrl.hostname);

  // Canonicalize google.com/maps and maps.google.com to https://www.google.com/maps...
  if (normalizedHost === "google.com") {
    cleanUrl.hostname = "www.google.com";
  } else if (normalizedHost === "maps.google.com") {
    cleanUrl.hostname = "www.google.com";
    if (cleanUrl.pathname === "/") {
      cleanUrl.pathname = "/maps";
    } else if (!cleanUrl.pathname.toLowerCase().startsWith("/maps")) {
      cleanUrl.pathname = `/maps${cleanUrl.pathname}`;
    }
  }

  // Strip known tracking & share-sheet parameters while preserving all destination semantics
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

  // For partial/ambiguous destinations, preserve the URL faithfully without extra rewriting
  if (extracted.verificationStatus === "partial") {
    return {
      directUrl: cleanUrl.toString(),
      strippedTrackingParams: Array.from(new Set(stripped)),
    };
  }

  // If the URL has a query_place_id or place_id on a /maps/search/?api=1 URL, keep it intact
  // Remove empty hash fragments if present
  if (cleanUrl.hash === "#") {
    cleanUrl.hash = "";
  }

  return {
    directUrl: cleanUrl.toString(),
    strippedTrackingParams: Array.from(new Set(stripped)),
  };
}

/**
 * Stage 10: Verifies the generated direct URL is structurally valid, HTTPS,
 * points to an approved Google Maps host, and preserves destination semantics.
 */
export function verifyDirectOutput(
  directUrlString: string,
  expectedType: DestinationType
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
  if (host !== "www.google.com" && host !== "maps.google.com") {
    return false;
  }

  const reExtracted = inspectMapsDestination(parsed);
  if (!reExtracted) return false;
  if (reExtracted.type !== expectedType) return false;

  return true;
}
