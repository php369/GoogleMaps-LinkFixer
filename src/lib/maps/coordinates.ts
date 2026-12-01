import type { CoordinateSource, DestinationCoordinates } from "./types";

const COORD_PAIR_REGEX = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/;
const LOC_COORD_PAIR_REGEX = /^loc:(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/i;
const DMS_PAIR_REGEX =
  /^(\d{1,3})°(\d{1,2})'([\d.]+)"([NS])[\s+]+(\d{1,3})°(\d{1,2})'([\d.]+)"([EW])$/i;

export function isValidLatitude(lat: number): boolean {
  return Number.isFinite(lat) && lat >= -90 && lat <= 90;
}

export function isValidLongitude(lng: number): boolean {
  return Number.isFinite(lng) && lng >= -180 && lng <= 180;
}

/**
 * Counts decimal places from the raw source coordinate string without adding
 * artificial digits.
 */
export function countDecimalPlaces(rawCoord: string): number {
  const cleaned = rawCoord.trim();
  const dotIdx = cleaned.indexOf(".");
  if (dotIdx === -1) return 0;
  return Math.max(0, cleaned.length - dotIdx - 1);
}

/**
 * Formats a coordinate string cleanly for display while never inventing trailing
 * zeros or extra precision beyond the original source. Caps excessive floating
 * point tails (> 8 decimals) at 8 decimals without zero-padding.
 */
export function formatPreservedCoordinate(rawCoord: string, numericValue: number): string {
  const trimmed = rawCoord.trim().replace(/^\+/, "");
  const decimals = countDecimalPlaces(trimmed);
  if (decimals <= 8 && /^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    // Normalize "-0" or "-0.0" to "0"
    if (numericValue === 0) {
      return decimals > 0 ? `0.${"0".repeat(decimals)}` : "0";
    }
    return trimmed;
  }
  const rounded = Number(numericValue.toFixed(8));
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

export type CoordinateParseResult =
  | {
      kind: "valid";
      lat: number;
      lng: number;
      latText: string;
      lngText: string;
      precisionDecimals: number;
      precisionLabel?: string;
    }
  | { kind: "out_of_range" }
  | { kind: "not_coords" };

export function inspectCoordinatePair(raw: string | null): CoordinateParseResult {
  if (!raw) return { kind: "not_coords" };
  const trimmed = raw.trim();
  const match =
    COORD_PAIR_REGEX.exec(trimmed) ?? LOC_COORD_PAIR_REGEX.exec(trimmed);
  if (!match) return { kind: "not_coords" };

  const rawLat = match[1]!;
  const rawLng = match[2]!;
  const lat = Number(rawLat);
  const lng = Number(rawLng);
  if (!isValidLatitude(lat) || !isValidLongitude(lng)) {
    return { kind: "out_of_range" };
  }

  const normalizedLat = lat === 0 ? 0 : lat;
  const normalizedLng = lng === 0 ? 0 : lng;

  return {
    kind: "valid",
    lat: normalizedLat,
    lng: normalizedLng,
    latText: formatPreservedCoordinate(rawLat, normalizedLat),
    lngText: formatPreservedCoordinate(rawLng, normalizedLng),
    precisionDecimals: Math.min(
      countDecimalPlaces(rawLat),
      countDecimalPlaces(rawLng)
    ),
  };
}

/**
 * Parses a DMS coordinate string like `37°46'29.6"N 122°25'09.8"W` into
 * validated decimal coordinates.
 */
export function inspectDmsCoordinatePair(raw: string | null): CoordinateParseResult {
  if (!raw) return { kind: "not_coords" };
  const match = DMS_PAIR_REGEX.exec(raw.trim());
  if (!match) return { kind: "not_coords" };

  const latDeg = Number(match[1]);
  const latMin = Number(match[2]);
  const latSec = Number(match[3]);
  const latHem = match[4]!.toUpperCase();

  const lngDeg = Number(match[5]);
  const lngMin = Number(match[6]);
  const lngSec = Number(match[7]);
  const lngHem = match[8]!.toUpperCase();

  if (
    !Number.isFinite(latDeg) ||
    !Number.isFinite(latMin) ||
    !Number.isFinite(latSec) ||
    !Number.isFinite(lngDeg) ||
    !Number.isFinite(lngMin) ||
    !Number.isFinite(lngSec) ||
    latMin >= 60 ||
    latSec >= 60 ||
    lngMin >= 60 ||
    lngSec >= 60
  ) {
    return { kind: "out_of_range" };
  }

  const rawLatVal = latDeg + latMin / 60 + latSec / 3600;
  const rawLngVal = lngDeg + lngMin / 60 + lngSec / 3600;
  const lat = latHem === "S" ? -rawLatVal : rawLatVal;
  const lng = lngHem === "W" ? -rawLngVal : rawLngVal;

  if (!isValidLatitude(lat) || !isValidLongitude(lng)) {
    return { kind: "out_of_range" };
  }

  const latSecRaw = match[3]!;
  const lngSecRaw = match[7]!;
  const secDecimals = Math.min(
    countDecimalPlaces(latSecRaw),
    countDecimalPlaces(lngSecRaw)
  );
  // DMS resolution: 1" (~31 m -> 3 eq. decimals), 0.1" (~3.1 m -> 4 eq. decimals),
  // >= 0.01" (~0.31 m -> 5 eq. decimals). Never overstate beyond 10-char OLC unless >= 0.01".
  const precisionDecimals = secDecimals >= 2 ? 5 : secDecimals === 1 ? 4 : 3;
  const precisionLabel =
    secDecimals >= 2
      ? `DMS 0.${"0".repeat(secDecimals - 1)}1" precision`
      : secDecimals === 1
        ? `DMS 0.1" arcsecond precision`
        : `DMS 1" arcsecond precision`;

  const roundedLat = Number(lat.toFixed(6));
  const roundedLng = Number(lng.toFixed(6));

  return {
    kind: "valid",
    lat: roundedLat === 0 ? 0 : roundedLat,
    lng: roundedLng === 0 ? 0 : roundedLng,
    latText: String(roundedLat === 0 ? 0 : roundedLat),
    lngText: String(roundedLng === 0 ? 0 : roundedLng),
    precisionDecimals,
    precisionLabel,
  };
}

export function buildDestinationCoordinates(
  lat: number,
  lng: number,
  latText: string,
  lngText: string,
  source: CoordinateSource,
  zoom?: number,
  precisionDecimals?: number,
  precisionLabel?: string
): DestinationCoordinates {
  return {
    lat: lat === 0 ? 0 : lat,
    lng: lng === 0 ? 0 : lng,
    latText,
    lngText,
    source,
    ...(zoom !== undefined ? { zoom } : {}),
    ...(precisionDecimals !== undefined ? { precisionDecimals } : {}),
    ...(precisionLabel ? { precisionLabel } : {}),
  };
}
