import { TRACKING_QUERY_PARAMS } from "./constants";
import {
  buildDestinationCoordinates,
  formatPreservedCoordinate,
  inspectCoordinatePair,
  inspectDmsCoordinatePair,
  isValidLatitude,
  isValidLongitude,
} from "./coordinates";
import { normalizeHostname } from "./security";
import type {
  DestinationCoordinates,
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

const PATH_AT_COORDS_REGEX =
  /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:,(\d+(?:\.\d+)?)([zm]))?/;
const DATA_COORDS_GLOBAL_REGEX = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g;
const DMS_PLACE_REGEX =
  /^\d{1,3}°\d{1,2}'[\d.]+"[NS][\s+]+\d{1,3}°\d{1,2}'[\d.]+"([EW])$/i;
const PLACE_ID_TOKEN_REGEX = /^[A-Za-z0-9_-]{10,}$/;
const DATA_PLACE_ID_REGEX = /!1s(ChIJ[A-Za-z0-9_-]+)/;
const DATA_FTID_REGEX = /!1s(0x[0-9a-fA-F]+:0x[0-9a-fA-F]+)/;
const STREET_NUMBER_PREFIX_REGEX = /^\d+[A-Za-z]?(?:-\d+)?\s+\S/;

function safeDecodeDataSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function extractDataBlob(url: URL): string {
  const queryData = url.searchParams.get("data");
  if (queryData) return safeDecodeDataSegment(queryData);
  const segments = url.pathname.split("/");
  for (const segment of segments) {
    if (segment.startsWith("data=")) {
      return safeDecodeDataSegment(segment.slice("data=".length));
    }
    const decoded = safeDecodeDataSegment(segment);
    if (decoded.startsWith("data=")) {
      return decoded.slice("data=".length);
    }
  }
  return "";
}

type PathDataExtraction = {
  destinationPin?: DestinationCoordinates;
  viewportAt?: DestinationCoordinates;
  hasAmbiguousDataPins: boolean;
  outOfRange: boolean;
};

function extractPathAndDataCoordinates(url: URL): PathDataExtraction {
  let destinationPin: DestinationCoordinates | undefined;
  let viewportAt: DestinationCoordinates | undefined;
  let hasAmbiguousDataPins = false;

  const dataParam = extractDataBlob(url);
  if (dataParam) {
    const matches = Array.from(dataParam.matchAll(DATA_COORDS_GLOBAL_REGEX));
    for (const match of matches) {
      const lat = Number(match[1]!);
      const lng = Number(match[2]!);
      if (!isValidLatitude(lat) || !isValidLongitude(lng)) {
        return { hasAmbiguousDataPins: false, outOfRange: true };
      }
    }

    if (matches.length === 1) {
      const onlyMatch = matches[0]!;
      const rawLat = onlyMatch[1]!;
      const rawLng = onlyMatch[2]!;
      const lat = Number(rawLat);
      const lng = Number(rawLng);
      destinationPin = buildDestinationCoordinates(
        lat,
        lng,
        formatPreservedCoordinate(rawLat, lat),
        formatPreservedCoordinate(rawLng, lng),
        "data_pin"
      );
    } else if (matches.length > 1) {
      hasAmbiguousDataPins = true;
    }
  }

  const atMatch = PATH_AT_COORDS_REGEX.exec(url.pathname);
  if (atMatch) {
    const rawLat = atMatch[1]!;
    const rawLng = atMatch[2]!;
    const lat = Number(rawLat);
    const lng = Number(rawLng);
    if (!isValidLatitude(lat) || !isValidLongitude(lng)) {
      return { hasAmbiguousDataPins, outOfRange: true };
    }
    const zoomVal = atMatch[3] ? Number(atMatch[3]) : undefined;
    viewportAt = buildDestinationCoordinates(
      lat,
      lng,
      formatPreservedCoordinate(rawLat, lat),
      formatPreservedCoordinate(rawLng, lng),
      "viewport_at",
      zoomVal !== undefined && Number.isFinite(zoomVal) ? zoomVal : undefined
    );
  }

  return { destinationPin, viewportAt, hasAmbiguousDataPins, outOfRange: false };
}

/**
 * Checks whether a single !3d!4d data pin inside a /maps/dir/ URL could safely
 * belong to the destination rather than an origin or intermediate waypoint.
 */
function resolveDirectionsDataPin(
  url: URL,
  pin: DestinationCoordinates | undefined,
  origin?: string
): DestinationCoordinates | undefined {
  if (!pin) return undefined;

  if (origin) {
    const originCoord = inspectCoordinatePair(origin);
    if (
      originCoord.kind === "valid" &&
      Math.abs(pin.lat - originCoord.lat) < 1e-6 &&
      Math.abs(pin.lng - originCoord.lng) < 1e-6
    ) {
      return undefined;
    }
  }

  const dataParam = extractDataBlob(url);
  if (!dataParam) return pin;

  const pinMatch = /!3d-?\d+(?:\.\d+)?!4d-?\d+(?:\.\d+)?/.exec(dataParam);
  if (!pinMatch) return undefined;

  const waypointBlocks = Array.from(dataParam.matchAll(/!1m\d+/g));
  if (waypointBlocks.length >= 2) {
    const lastBlockIndex = waypointBlocks[waypointBlocks.length - 1]!.index ?? 0;
    // If the !3d!4d pin sits before the final !1m waypoint block, it belongs to origin/waypoint
    if (pinMatch.index < lastBlockIndex) {
      return undefined;
    }
  }

  // When an origin exists alongside a directions route blob (!4m...) without an explicit !8m2 final pin marker,
  // treat the single !3d!4d conservatively as ambiguous rather than risking an origin/waypoint pin.
  if (origin && /!4m\d+/.test(dataParam) && !dataParam.includes("!8m2!3d")) {
    return undefined;
  }

  return pin;
}

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment.replace(/\+/g, " ")).trim();
  } catch {
    return segment.trim();
  }
}

/**
 * Splits a decoded place/address label into { placeName, address } only when
 * structural cues clearly indicate an address or "Name, Street/City..." pattern,
 * avoiding corruption of place names like "Joe's Pizza, Inc.".
 */
export function splitPlaceNameAndAddress(rawLabel?: string): {
  placeName?: string;
  address?: string;
} {
  if (!rawLabel) return {};
  const label = rawLabel.trim();
  if (!label) return {};

  const commaParts = label
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  if (commaParts.length >= 2 && STREET_NUMBER_PREFIX_REGEX.test(commaParts[0]!)) {
    return { address: label };
  }

  if (commaParts.length >= 3) {
    return {
      placeName: commaParts[0],
      address: commaParts.slice(1).join(", "),
    };
  }

  if (
    commaParts.length === 2 &&
    (/\d/.test(commaParts[1]!) || commaParts[1]!.length >= 4) &&
    !/^(inc\.?|llc|ltd\.?|co\.?)$/i.test(commaParts[1]!)
  ) {
    return {
      placeName: commaParts[0],
      address: commaParts[1],
    };
  }

  return { placeName: label };
}

export type DestinationInspectionResult =
  | { ok: true; extracted: ExtractedDestination }
  | { ok: false; reason: "invalid_coordinates" | "missing_destination" };

/**
 * Stages 7 & 8: Validates that a Google Maps URL contains a genuine Maps route,
 * interface, or destination, rejects out-of-range coordinate pairs, and cleanly
 * separates verified destination coordinates from viewport/camera coordinates.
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

  const pathDataCoords = extractPathAndDataCoordinates(url);
  if (pathDataCoords.outOfRange) {
    return { ok: false, reason: "invalid_coordinates" };
  }

  const qParam = params.get("q");
  const queryParam = params.get("query");
  const llRaw = params.get("ll");
  const centerRaw = params.get("center");
  const viewpointRaw = params.get("viewpoint");
  const zoomRaw = params.get("zoom");
  const parsedZoom =
    zoomRaw !== null &&
    zoomRaw.trim() !== "" &&
    Number.isFinite(Number(zoomRaw)) &&
    Number(zoomRaw) >= 0 &&
    Number(zoomRaw) <= 23
      ? Number(zoomRaw)
      : undefined;

  const qCheck = inspectCoordinatePair(qParam);
  const queryCheck = inspectCoordinatePair(queryParam);
  const llCheck = inspectCoordinatePair(llRaw);
  const centerCheck = inspectCoordinatePair(centerRaw);
  const viewpointCheck = inspectCoordinatePair(viewpointRaw);

  if (
    qCheck.kind === "out_of_range" ||
    queryCheck.kind === "out_of_range" ||
    llCheck.kind === "out_of_range" ||
    centerCheck.kind === "out_of_range" ||
    viewpointCheck.kind === "out_of_range" ||
    (llRaw !== null && llCheck.kind === "not_coords") ||
    (centerRaw !== null && centerCheck.kind === "not_coords") ||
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

  // Prioritize explicit destination pin coordinates; NEVER promote @lat,lng, center=, or ll= here.
  const queryDestinationCoordinates: DestinationCoordinates | undefined =
    qCheck.kind === "valid"
      ? buildDestinationCoordinates(
          qCheck.lat,
          qCheck.lng,
          qCheck.latText,
          qCheck.lngText,
          "query_param"
        )
      : queryCheck.kind === "valid"
        ? buildDestinationCoordinates(
            queryCheck.lat,
            queryCheck.lng,
            queryCheck.latText,
            queryCheck.lngText,
            "query_param"
          )
        : undefined;

  const destinationCoordinates: DestinationCoordinates | undefined =
    pathDataCoords.destinationPin ?? queryDestinationCoordinates;

  const mapCenterViewport =
    centerCheck.kind === "valid"
      ? buildDestinationCoordinates(
          centerCheck.lat,
          centerCheck.lng,
          centerCheck.latText,
          centerCheck.lngText,
          "map_center",
          parsedZoom
        )
      : undefined;

  const llViewport =
    llCheck.kind === "valid"
      ? buildDestinationCoordinates(
          llCheck.lat,
          llCheck.lng,
          llCheck.latText,
          llCheck.lngText,
          "ll_param",
          parsedZoom
        )
      : undefined;

  const viewportCoordinates =
    pathDataCoords.viewportAt ?? mapCenterViewport ?? llViewport;

  // 1. Directions URLs (/maps/dir or /maps/dir/...)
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
        (s) =>
          s.length > 0 &&
          !s.startsWith("@") &&
          !s.startsWith("data=") &&
          !safeDecodeDataSegment(s).startsWith("data=")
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

    let dirCoords: DestinationCoordinates | undefined;
    if (destination) {
      const destCoordCheck = inspectCoordinatePair(destination);
      if (destCoordCheck.kind === "out_of_range") {
        return { ok: false, reason: "invalid_coordinates" };
      }
      if (destCoordCheck.kind === "valid") {
        dirCoords = buildDestinationCoordinates(
          destCoordCheck.lat,
          destCoordCheck.lng,
          destCoordCheck.latText,
          destCoordCheck.lngText,
          "directions_endpoint"
        );
      }
    }

    if (!dirCoords) {
      dirCoords =
        queryDestinationCoordinates ??
        resolveDirectionsDataPin(url, pathDataCoords.destinationPin, origin);
    }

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
        coordinates: dirCoords,
        viewportCoordinates,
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
    let dirCoords: DestinationCoordinates | undefined;
    if (destParam) {
      const destCoordCheck = inspectCoordinatePair(destParam);
      if (destCoordCheck.kind === "out_of_range") {
        return { ok: false, reason: "invalid_coordinates" };
      }
      if (destCoordCheck.kind === "valid") {
        dirCoords = buildDestinationCoordinates(
          destCoordCheck.lat,
          destCoordCheck.lng,
          destCoordCheck.latText,
          destCoordCheck.lngText,
          "directions_endpoint"
        );
      }
    }

    if (!dirCoords) {
      dirCoords =
        queryDestinationCoordinates ??
        resolveDirectionsDataPin(url, pathDataCoords.destinationPin, originParam);
    }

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
        coordinates: dirCoords,
        viewportCoordinates,
        directions: {
          origin: originParam,
          destination: destParam,
          travelMode,
        },
        strippedTrackingParams: [],
      },
    };
  }

  // 2. Street View / Panorama / Shortlist / Placelist / map_action=map / My Maps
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
          coordinates: destinationCoordinates,
          viewportCoordinates,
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
          coordinates: destinationCoordinates,
          viewportCoordinates,
          strippedTrackingParams: [],
        },
      };
    }
    return { ok: false, reason: "missing_destination" };
  }

  if (mapAction === "pano" || pano || viewpointCheck.kind === "valid") {
    const panoCoords =
      viewpointCheck.kind === "valid"
        ? buildDestinationCoordinates(
            viewpointCheck.lat,
            viewpointCheck.lng,
            viewpointCheck.latText,
            viewpointCheck.lngText,
            "viewpoint_param"
          )
        : destinationCoordinates;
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
        viewportCoordinates,
        strippedTrackingParams: [],
      },
    };
  }

  if (mapAction === "map") {
    const mapCenter = mapCenterViewport ?? llViewport ?? pathDataCoords.viewportAt;
    if (mapCenter) {
      return {
        ok: true,
        extracted: {
          type: "coordinates",
          verificationStatus: "accepted_unverified",
          placeVerificationNote:
            "Viewport map center coordinates detected without a pinned destination.",
          viewportCoordinates: mapCenter,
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
      !firstSegment.startsWith("data=") &&
      !safeDecodeDataSegment(firstSegment).startsWith("data=")
        ? safeDecode(firstSegment)
        : undefined;

    if (decodedSegment && DMS_PLACE_REGEX.test(decodedSegment)) {
      let pinCoords = destinationCoordinates;
      if (!pinCoords) {
        const dmsCheck = inspectDmsCoordinatePair(decodedSegment);
        if (dmsCheck.kind === "out_of_range") {
          return { ok: false, reason: "invalid_coordinates" };
        }
        if (dmsCheck.kind === "valid") {
          pinCoords = buildDestinationCoordinates(
            dmsCheck.lat,
            dmsCheck.lng,
            dmsCheck.latText,
            dmsCheck.lngText,
            "dms_path",
            undefined,
            dmsCheck.precisionDecimals,
            dmsCheck.precisionLabel
          );
        }
      }
      return {
        ok: true,
        extracted: {
          type: "coordinates",
          verificationStatus: "verified",
          placeVerificationNote: VERIFIED_STRUCTURE_NOTE,
          coordinates: pinCoords,
          viewportCoordinates,
          query: decodedSegment,
          strippedTrackingParams: [],
        },
      };
    }

    if (decodedSegment) {
      const pathCoordCheck = inspectCoordinatePair(decodedSegment);
      if (pathCoordCheck.kind === "out_of_range") {
        return { ok: false, reason: "invalid_coordinates" };
      }
      if (pathCoordCheck.kind === "valid") {
        const pinCoords =
          destinationCoordinates ??
          buildDestinationCoordinates(
            pathCoordCheck.lat,
            pathCoordCheck.lng,
            pathCoordCheck.latText,
            pathCoordCheck.lngText,
            "decimal_path"
          );
        return {
          ok: true,
          extracted: {
            type: "coordinates",
            verificationStatus: "verified",
            placeVerificationNote: VERIFIED_STRUCTURE_NOTE,
            coordinates: pinCoords,
            viewportCoordinates,
            query: decodedSegment,
            strippedTrackingParams: [],
          },
        };
      }
    }

    if (
      !decodedSegment &&
      !placeId &&
      !validCid &&
      !validFtid &&
      !destinationCoordinates &&
      !viewportCoordinates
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

    const { placeName, address } = splitPlaceNameAndAddress(decodedSegment);
    const hasStrongId = Boolean(
      placeId || validCid || validFtid || destinationCoordinates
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
        placeName,
        address,
        coordinates: destinationCoordinates,
        viewportCoordinates,
        strippedTrackingParams: [],
      },
    };
  }

  if (placeId || validCid || validFtid) {
    const label = queryParam ?? qParam ?? undefined;
    const isCoordLabel = label
      ? inspectCoordinatePair(label).kind !== "not_coords"
      : false;
    const { placeName, address } = isCoordLabel
      ? {}
      : splitPlaceNameAndAddress(label);

    return {
      ok: true,
      extracted: {
        type: "place",
        verificationStatus: "verified",
        placeVerificationNote: VERIFIED_STRUCTURE_NOTE,
        placeId,
        cid: validCid,
        ftid: validFtid,
        placeName,
        address,
        coordinates: destinationCoordinates,
        viewportCoordinates,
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
      !firstSegment.startsWith("data=") &&
      !safeDecodeDataSegment(firstSegment).startsWith("data=")
        ? safeDecode(firstSegment)
        : undefined;

    const searchQuery = queryParam?.trim() || qParam?.trim() || pathQuery;
    if (!searchQuery && !destinationCoordinates && !viewportCoordinates) {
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
    }

    return {
      ok: true,
      extracted: {
        type: "search",
        verificationStatus: "accepted_unverified",
        placeVerificationNote: ACCEPTED_UNVERIFIED_NOTE,
        query: searchQuery,
        coordinates: destinationCoordinates,
        viewportCoordinates,
        strippedTrackingParams: [],
      },
    };
  }

  // 5. Coordinate / Dropped Pin URLs (including 0,0)
  if (qCheck.kind === "valid" || queryCheck.kind === "valid") {
    const valid =
      qCheck.kind === "valid"
        ? qCheck
        : (queryCheck as Extract<typeof queryCheck, { kind: "valid" }>);
    return {
      ok: true,
      extracted: {
        type: "coordinates",
        verificationStatus: "verified",
        placeVerificationNote: VERIFIED_STRUCTURE_NOTE,
        coordinates: buildDestinationCoordinates(
          valid.lat,
          valid.lng,
          valid.latText,
          valid.lngText,
          "query_param"
        ),
        viewportCoordinates,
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
        coordinates: destinationCoordinates,
        viewportCoordinates,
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
        coordinates: buildDestinationCoordinates(
          llCheck.lat,
          llCheck.lng,
          llCheck.latText,
          llCheck.lngText,
          "ll_param"
        ),
        viewportCoordinates: pathDataCoords.viewportAt ?? mapCenterViewport,
        strippedTrackingParams: [],
      },
    };
  }

  if (destinationCoordinates) {
    return {
      ok: true,
      extracted: {
        type: "coordinates",
        verificationStatus: "verified",
        placeVerificationNote: VERIFIED_STRUCTURE_NOTE,
        coordinates: destinationCoordinates,
        viewportCoordinates,
        strippedTrackingParams: [],
      },
    };
  }

  // Viewport-only /@lat,lng,zoom URL (no destination pin or query)
  if (viewportCoordinates) {
    return {
      ok: true,
      extracted: {
        type: "coordinates",
        verificationStatus: "accepted_unverified",
        placeVerificationNote:
          "Viewport camera center coordinates detected (@lat,lng), without a pinned destination.",
        viewportCoordinates,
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
