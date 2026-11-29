import { TRACKING_QUERY_PARAMS } from "./constants";
import { normalizeHostname } from "./security";
import type {
  DestinationType,
  DestinationVerificationStatus,
  ExtractedDestination,
} from "./types";

const VERIFIED_STRUCTURE_NOTE =
  "Destination identifiers extracted from URL. Real-world place existence is not checked against the Google Places API.";

const ACCEPTED_UNVERIFIED_NOTE =
  "Valid Google Maps URL accepted without alteration, but it lacks a unique Place ID or verified coordinates.";

const INCOMPLETE_INTERFACE_NOTE =
  "Valid Google Maps interface URL, but specific origin, destination, or query parameters are missing.";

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

export type CoordinateParseResult =
  | { kind: "valid"; lat: number; lng: number }
  | { kind: "out_of_range" }
  | { kind: "not_coords" };

function inspectCoordinatePair(raw: string | null): CoordinateParseResult {
  if (!raw) return { kind: "not_coords" };
  const trimmed = raw.trim();
  const match =
    COORD_PAIR_REGEX.exec(trimmed) ?? LOC_COORD_PAIR_REGEX.exec(trimmed);
  if (!match) return { kind: "not_coords" };

  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!isValidLatitude(lat) || !isValidLongitude(lng)) {
    return { kind: "out_of_range" };
  }
  return { kind: "valid", lat, lng };
}

function extractDataBlob(url: URL): string {
  const queryData = url.searchParams.get("data");
  if (queryData) return queryData;
  const segments = url.pathname.split("/");
  const pathData = segments.find((s) => s.startsWith("data="));
  return pathData ? pathData.slice("data=".length) : "";
}

function extractCoordinatesFromPathOrData(
  url: URL
):
  | { kind: "valid"; lat: number; lng: number; zoom?: number; isPinned: boolean }
  | { kind: "out_of_range" }
  | { kind: "none" } {
  const dataParam = extractDataBlob(url);
  if (dataParam) {
    const dataMatch = DATA_COORDS_REGEX.exec(dataParam);
    if (dataMatch) {
      const lat = Number(dataMatch[1]);
      const lng = Number(dataMatch[2]);
      if (!isValidLatitude(lat) || !isValidLongitude(lng)) {
        return { kind: "out_of_range" };
      }
      return { kind: "valid", lat, lng, isPinned: true };
    }
  }

  const atMatch = PATH_AT_COORDS_REGEX.exec(url.pathname);
  if (atMatch) {
    const lat = Number(atMatch[1]);
    const lng = Number(atMatch[2]);
    if (!isValidLatitude(lat) || !isValidLongitude(lng)) {
      return { kind: "out_of_range" };
    }
    const zoomVal = atMatch[3] ? Number(atMatch[3]) : undefined;
    return {
      kind: "valid",
      lat,
      lng,
      zoom:
        zoomVal !== undefined && Number.isFinite(zoomVal) ? zoomVal : undefined,
      isPinned: false,
    };
  }

  return { kind: "none" };
}

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment.replace(/\+/g, " ")).trim();
  } catch {
    return segment.trim();
  }
}

export type DestinationInspectionResult =
  | { ok: true; extracted: ExtractedDestination }
  | { ok: false; reason: "invalid_coordinates" | "missing_destination" };

/**
 * Stages 7 & 8: Validates that a Google Maps URL contains a genuine Maps route,
 * interface, or destination, rejects out-of-range coordinate pairs, and distinguishes
 * identifiable destinations from accepted-unverified and incomplete interface links.
 */
export function inspectMapsDestinationDetailed(
  url: URL
): DestinationInspectionResult {
  const hostname = normalizeHostname(url.hostname);
  if (
    hostname !== "google.com" &&
    hostname !== "www.google.com" &&
    hostname !== "maps.google.com"
  ) {
    return { ok: false, reason: "missing_destination" };
  }

  const pathname = url.pathname;
  const lowerPath = pathname.toLowerCase();
  const params = url.searchParams;

  // Reject out-of-range coordinates explicitly before falling back to text parsing
  const pathDataCoords = extractCoordinatesFromPathOrData(url);
  if (pathDataCoords.kind === "out_of_range") {
    return { ok: false, reason: "invalid_coordinates" };
  }

  const qParam = params.get("q");
  const queryParam = params.get("query");
  const llRaw = params.get("ll") ?? params.get("center");
  const viewpointRaw = params.get("viewpoint");

  const qCheck = inspectCoordinatePair(qParam);
  const queryCheck = inspectCoordinatePair(queryParam);
  const llCheck = inspectCoordinatePair(llRaw);
  const viewpointCheck = inspectCoordinatePair(viewpointRaw);

  if (
    qCheck.kind === "out_of_range" ||
    queryCheck.kind === "out_of_range" ||
    llCheck.kind === "out_of_range" ||
    viewpointCheck.kind === "out_of_range" ||
    (llRaw !== null && llCheck.kind === "not_coords") ||
    (viewpointRaw !== null && viewpointCheck.kind === "not_coords")
  ) {
    return { ok: false, reason: "invalid_coordinates" };
  }

  const queryPlaceId =
    params.get("query_place_id") ?? params.get("place_id") ?? undefined;
  const validPlaceIdParam =
    queryPlaceId && PLACE_ID_TOKEN_REGEX.test(queryPlaceId)
      ? queryPlaceId
      : undefined;

  const dataParam = extractDataBlob(url);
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

  const coordinates =
    pathDataCoords.kind === "valid"
      ? {
          lat: pathDataCoords.lat,
          lng: pathDataCoords.lng,
          zoom: pathDataCoords.zoom,
        }
      : qCheck.kind === "valid"
        ? { lat: qCheck.lat, lng: qCheck.lng }
        : queryCheck.kind === "valid"
          ? { lat: queryCheck.lat, lng: queryCheck.lng }
          : llCheck.kind === "valid"
            ? { lat: llCheck.lat, lng: llCheck.lng }
            : undefined;

  // 1. Directions URLs (/maps/dir or /maps/dir/...)
  // Supports both full routes and incomplete directions interface URLs like /maps/dir/?api=1
  const originParam = params.get("origin") ?? params.get("saddr") ?? undefined;
  const destParam =
    params.get("destination") ?? params.get("daddr") ?? undefined;
  const travelMode =
    params.get("travelmode") ?? params.get("dirflg") ?? undefined;

  if (lowerPath === "/maps/dir" || lowerPath.startsWith("/maps/dir/")) {
    const rest = pathname.slice("/maps/dir".length).replace(/^\/+/, "");
    const rawSegments = rest
      .split("/")
      .filter(
        (s) => s.length > 0 && !s.startsWith("@") && !s.startsWith("data=")
      );

    const pathOrigin =
      rawSegments.length >= 2 ? safeDecode(rawSegments[0]!) : undefined;
    const pathDest =
      rawSegments.length >= 2
        ? safeDecode(rawSegments[1]!)
        : rawSegments.length === 1
          ? safeDecode(rawSegments[0]!)
          : undefined;

    const origin = originParam?.trim() || pathOrigin;
    const destination = destParam?.trim() || pathDest;

    const status: DestinationVerificationStatus = destination
      ? "verified"
      : "incomplete";

    return {
      ok: true,
      extracted: {
        type: "directions",
        verificationStatus: status,
        placeVerificationNote:
          status === "verified"
            ? VERIFIED_STRUCTURE_NOTE
            : INCOMPLETE_INTERFACE_NOTE,
        placeId,
        cid: validCid,
        ftid: validFtid,
        coordinates,
        directions: {
          origin,
          destination,
          travelMode,
        },
        strippedTrackingParams: [],
      },
    };
  }

  if (destParam || originParam) {
    const status: DestinationVerificationStatus = destParam
      ? "verified"
      : "incomplete";
    return {
      ok: true,
      extracted: {
        type: "directions",
        verificationStatus: status,
        placeVerificationNote:
          status === "verified"
            ? VERIFIED_STRUCTURE_NOTE
            : INCOMPLETE_INTERFACE_NOTE,
        placeId,
        cid: validCid,
        ftid: validFtid,
        coordinates,
        directions: {
          origin: originParam,
          destination: destParam,
          travelMode,
        },
        strippedTrackingParams: [],
      },
    };
  }

  // 2. Street View / Panorama / Shortlist / Placelist / My Maps
  const mapAction = params.get("map_action");
  const pano = params.get("pano");
  const mid = params.get("mid");

  if (mapAction === "shortlist") {
    const rawPlaceIds = params.get("place_ids");
    const parsedPlaceIds = rawPlaceIds
      ? rawPlaceIds
          .split(",")
          .map((id) => id.trim())
          .filter((id) => PLACE_ID_TOKEN_REGEX.test(id))
      : [];

    if (parsedPlaceIds.length > 0) {
      return {
        ok: true,
        extracted: {
          type: "other",
          verificationStatus: "verified",
          placeVerificationNote: VERIFIED_STRUCTURE_NOTE,
          placeId: parsedPlaceIds[0],
          placeIds: parsedPlaceIds,
          coordinates,
          strippedTrackingParams: [],
        },
      };
    }

    if (params.get("api") === "1" || rawPlaceIds === "") {
      return {
        ok: true,
        extracted: {
          type: "other",
          verificationStatus: "incomplete",
          placeVerificationNote: INCOMPLETE_INTERFACE_NOTE,
          strippedTrackingParams: [],
        },
      };
    }

    return { ok: false, reason: "missing_destination" };
  }

  if (lowerPath.startsWith("/maps/placelists/list/")) {
    const listId = pathname
      .slice("/maps/placelists/list/".length)
      .split("/")[0]
      ?.trim();
    if (listId && /^[A-Za-z0-9_-]{4,}$/.test(listId)) {
      return {
        ok: true,
        extracted: {
          type: "other",
          verificationStatus: "accepted_unverified",
          placeVerificationNote: ACCEPTED_UNVERIFIED_NOTE,
          coordinates,
          strippedTrackingParams: [],
        },
      };
    }
    return { ok: false, reason: "missing_destination" };
  }

  if (mapAction === "pano" || pano || viewpointCheck.kind === "valid") {
    const panoCoords =
      viewpointCheck.kind === "valid"
        ? { lat: viewpointCheck.lat, lng: viewpointCheck.lng }
        : coordinates;
    const status: DestinationVerificationStatus =
      pano || panoCoords ? "verified" : "incomplete";
    return {
      ok: true,
      extracted: {
        type: "other",
        verificationStatus: status,
        placeVerificationNote:
          status === "verified"
            ? VERIFIED_STRUCTURE_NOTE
            : INCOMPLETE_INTERFACE_NOTE,
        coordinates: panoCoords,
        strippedTrackingParams: [],
      },
    };
  }

  if (mapAction === "map") {
    if (llCheck.kind === "valid") {
      return {
        ok: true,
        extracted: {
          type: "coordinates",
          verificationStatus: "verified",
          placeVerificationNote: VERIFIED_STRUCTURE_NOTE,
          coordinates: { lat: llCheck.lat, lng: llCheck.lng },
          strippedTrackingParams: [],
        },
      };
    }
    if (params.get("api") === "1") {
      return {
        ok: true,
        extracted: {
          type: "other",
          verificationStatus: "incomplete",
          placeVerificationNote: INCOMPLETE_INTERFACE_NOTE,
          strippedTrackingParams: [],
        },
      };
    }
    return { ok: false, reason: "missing_destination" };
  }

  if (lowerPath.startsWith("/maps/d/") && mid) {
    return {
      ok: true,
      extracted: {
        type: "other",
        verificationStatus: "verified",
        placeVerificationNote: VERIFIED_STRUCTURE_NOTE,
        strippedTrackingParams: [],
      },
    };
  }

  // 3. Place URLs (/maps/place/... or place_id / query_place_id / cid / ftid)
  if (lowerPath === "/maps/place" || lowerPath.startsWith("/maps/place/")) {
    const rest = pathname.slice("/maps/place".length).replace(/^\/+/, "");
    const firstSegment = rest.split("/")[0] ?? "";
    const decodedSegment =
      firstSegment &&
      !firstSegment.startsWith("@") &&
      !firstSegment.startsWith("data=")
        ? safeDecode(firstSegment)
        : undefined;

    if (decodedSegment && DMS_PLACE_REGEX.test(decodedSegment)) {
      return {
        ok: true,
        extracted: {
          type: "coordinates",
          verificationStatus: "verified",
          placeVerificationNote: VERIFIED_STRUCTURE_NOTE,
          coordinates,
          query: decodedSegment,
          strippedTrackingParams: [],
        },
      };
    }

    if (
      !decodedSegment &&
      !placeId &&
      !validCid &&
      !validFtid &&
      !coordinates
    ) {
      return {
        ok: true,
        extracted: {
          type: "place",
          verificationStatus: "incomplete",
          placeVerificationNote: INCOMPLETE_INTERFACE_NOTE,
          strippedTrackingParams: [],
        },
      };
    }

    const hasStrongId = Boolean(
      placeId ||
        validCid ||
        validFtid ||
        (pathDataCoords.kind === "valid" && pathDataCoords.isPinned)
    );
    const status: DestinationVerificationStatus = hasStrongId
      ? "verified"
      : "accepted_unverified";

    return {
      ok: true,
      extracted: {
        type: "place",
        verificationStatus: status,
        placeVerificationNote:
          status === "verified"
            ? VERIFIED_STRUCTURE_NOTE
            : ACCEPTED_UNVERIFIED_NOTE,
        placeId,
        cid: validCid,
        ftid: validFtid,
        placeName: decodedSegment,
        coordinates,
        strippedTrackingParams: [],
      },
    };
  }

  if (placeId || validCid || validFtid) {
    const label = queryParam ?? qParam ?? undefined;
    return {
      ok: true,
      extracted: {
        type: "place",
        verificationStatus: "verified",
        placeVerificationNote: VERIFIED_STRUCTURE_NOTE,
        placeId,
        cid: validCid,
        ftid: validFtid,
        placeName:
          label && inspectCoordinatePair(label).kind === "not_coords"
            ? label
            : undefined,
        coordinates,
        strippedTrackingParams: [],
      },
    };
  }

  // 4. Search URLs (/maps/search/... or q=/query= non-coordinate text)
  if (lowerPath === "/maps/search" || lowerPath.startsWith("/maps/search/")) {
    const rest = pathname.slice("/maps/search".length).replace(/^\/+/, "");
    const firstSegment = rest.split("/")[0] ?? "";
    const pathQuery =
      firstSegment &&
      !firstSegment.startsWith("@") &&
      !firstSegment.startsWith("data=")
        ? safeDecode(firstSegment)
        : undefined;

    const searchQuery = queryParam?.trim() || qParam?.trim() || pathQuery;
    if (!searchQuery && !coordinates) {
      if (params.get("api") === "1") {
        return {
          ok: true,
          extracted: {
            type: "search",
            verificationStatus: "incomplete",
            placeVerificationNote: INCOMPLETE_INTERFACE_NOTE,
            strippedTrackingParams: [],
          },
        };
      }
      return { ok: false, reason: "missing_destination" };
    }

    if (searchQuery) {
      const searchCoord = inspectCoordinatePair(searchQuery);
      if (searchCoord.kind === "out_of_range") {
        return { ok: false, reason: "invalid_coordinates" };
      }
      if (searchCoord.kind === "valid") {
        return {
          ok: true,
          extracted: {
            type: "coordinates",
            verificationStatus: "verified",
            placeVerificationNote: VERIFIED_STRUCTURE_NOTE,
            coordinates: { lat: searchCoord.lat, lng: searchCoord.lng },
            query: searchQuery,
            strippedTrackingParams: [],
          },
        };
      }
    }

    return {
      ok: true,
      extracted: {
        type: "search",
        verificationStatus: "accepted_unverified",
        placeVerificationNote: ACCEPTED_UNVERIFIED_NOTE,
        query: searchQuery,
        coordinates,
        strippedTrackingParams: [],
      },
    };
  }

  // 5. Coordinate / Dropped Pin URLs (including 0,0)
  if (qCheck.kind === "valid" || queryCheck.kind === "valid") {
    const valid = qCheck.kind === "valid" ? qCheck : (queryCheck as { kind: "valid"; lat: number; lng: number });
    return {
      ok: true,
      extracted: {
        type: "coordinates",
        verificationStatus: "verified",
        placeVerificationNote: VERIFIED_STRUCTURE_NOTE,
        coordinates: { lat: valid.lat, lng: valid.lng },
        query: qParam ?? queryParam ?? undefined,
        strippedTrackingParams: [],
      },
    };
  }

  const textQuery = queryParam ?? qParam;
  if (textQuery && textQuery.trim().length > 0) {
    return {
      ok: true,
      extracted: {
        type: "search",
        verificationStatus: "accepted_unverified",
        placeVerificationNote: ACCEPTED_UNVERIFIED_NOTE,
        query: textQuery.trim(),
        coordinates,
        strippedTrackingParams: [],
      },
    };
  }

  if (llCheck.kind === "valid") {
    return {
      ok: true,
      extracted: {
        type: "coordinates",
        verificationStatus: "verified",
        placeVerificationNote: VERIFIED_STRUCTURE_NOTE,
        coordinates: { lat: llCheck.lat, lng: llCheck.lng },
        strippedTrackingParams: [],
      },
    };
  }

  if (pathDataCoords.kind === "valid") {
    const status: DestinationVerificationStatus = pathDataCoords.isPinned
      ? "verified"
      : "accepted_unverified";
    return {
      ok: true,
      extracted: {
        type: "coordinates",
        verificationStatus: status,
        placeVerificationNote:
          status === "verified"
            ? VERIFIED_STRUCTURE_NOTE
            : ACCEPTED_UNVERIFIED_NOTE,
        coordinates: {
          lat: pathDataCoords.lat,
          lng: pathDataCoords.lng,
          zoom: pathDataCoords.zoom,
        },
        strippedTrackingParams: [],
      },
    };
  }

  return { ok: false, reason: "missing_destination" };
}

/**
 * Backward-compatible helper returning ExtractedDestination or null.
 */
export function inspectMapsDestination(url: URL): ExtractedDestination | null {
  const result = inspectMapsDestinationDetailed(url);
  return result.ok ? result.extracted : null;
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

  if (
    extracted.verificationStatus === "accepted_unverified" ||
    extracted.verificationStatus === "incomplete"
  ) {
    if (cleanUrl.hash === "#") {
      cleanUrl.hash = "";
    }
    return {
      directUrl: cleanUrl.toString(),
      strippedTrackingParams: Array.from(new Set(stripped)),
    };
  }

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
