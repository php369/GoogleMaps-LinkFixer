import {
  countDecimalPlaces,
  isValidLatitude,
  isValidLongitude,
} from "./coordinates";
import type { DestinationCoordinates, PlusCodeResult } from "./types";

/**
 * TypeScript implementation of Google's official Open Location Code (Plus Code)
 * algorithm, faithful to https://github.com/google/open-location-code (Apache 2.0).
 */

export const OLC_CODE_PRECISION_NORMAL = 10;
export const OLC_CODE_PRECISION_EXTRA = 11;

const SEPARATOR = "+";
const SEPARATOR_POSITION = 8;
const PADDING_CHARACTER = "0";
const CODE_ALPHABET = "23456789CFGHJMPQRVWX";
const ENCODING_BASE = CODE_ALPHABET.length; // 20
const LATITUDE_MAX = 90;
const LONGITUDE_MAX = 180;
const MIN_DIGIT_COUNT = 2;
const MAX_DIGIT_COUNT = 15;
const PAIR_CODE_LENGTH = 10;
const PAIR_FIRST_PLACE_VALUE = Math.pow(ENCODING_BASE, PAIR_CODE_LENGTH / 2 - 1);
const PAIR_PRECISION = Math.pow(ENCODING_BASE, 3); // 8000
const GRID_CODE_LENGTH = MAX_DIGIT_COUNT - PAIR_CODE_LENGTH; // 5
const GRID_COLUMNS = 4;
const GRID_ROWS = 5;
const GRID_LAT_FIRST_PLACE_VALUE = Math.pow(GRID_ROWS, GRID_CODE_LENGTH - 1);
const GRID_LNG_FIRST_PLACE_VALUE = Math.pow(GRID_COLUMNS, GRID_CODE_LENGTH - 1);
const FINAL_LAT_PRECISION =
  PAIR_PRECISION * Math.pow(GRID_ROWS, MAX_DIGIT_COUNT - PAIR_CODE_LENGTH);
const FINAL_LNG_PRECISION =
  PAIR_PRECISION * Math.pow(GRID_COLUMNS, MAX_DIGIT_COUNT - PAIR_CODE_LENGTH);

export interface OlcCodeArea {
  latitudeLo: number;
  longitudeLo: number;
  latitudeHi: number;
  longitudeHi: number;
  latitudeCenter: number;
  longitudeCenter: number;
  codeLength: number;
}

/**
 * Converts latitude and longitude into Open Location Code integer grid units
 * following the exact official specification (clipping latitude to [-90, 90]
 * and normalizing longitude to [-180, 180)).
 */
export function locationToIntegers(
  latitude: number,
  longitude: number
): [number, number] {
  let latVal = Math.floor(latitude * FINAL_LAT_PRECISION);
  latVal += LATITUDE_MAX * FINAL_LAT_PRECISION;
  if (latVal < 0) {
    latVal = 0;
  } else if (latVal >= 2 * LATITUDE_MAX * FINAL_LAT_PRECISION) {
    latVal = 2 * LATITUDE_MAX * FINAL_LAT_PRECISION - 1;
  }

  let lngVal = Math.floor(longitude * FINAL_LNG_PRECISION);
  lngVal += LONGITUDE_MAX * FINAL_LNG_PRECISION;
  const maxLngInt = 2 * LONGITUDE_MAX * FINAL_LNG_PRECISION;
  if (lngVal < 0) {
    lngVal = (lngVal % maxLngInt) + maxLngInt;
  } else if (lngVal >= maxLngInt) {
    lngVal = lngVal % maxLngInt;
  }

  return [latVal, lngVal];
}

/**
 * Encodes integer grid units into an Open Location Code string.
 */
export function encodeIntegers(
  latIntInput: number,
  lngIntInput: number,
  codeLengthInput = OLC_CODE_PRECISION_NORMAL
): string {
  const codeLength = Math.min(MAX_DIGIT_COUNT, Number(codeLengthInput));
  if (
    !Number.isFinite(latIntInput) ||
    !Number.isFinite(lngIntInput) ||
    !Number.isFinite(codeLength)
  ) {
    throw new Error("Open Location Code parameters must be finite numbers.");
  }
  if (
    codeLength < MIN_DIGIT_COUNT ||
    (codeLength < PAIR_CODE_LENGTH && codeLength % 2 === 1)
  ) {
    throw new Error(`Invalid Open Location Code length: ${codeLength}`);
  }

  let latInt = latIntInput;
  let lngInt = lngIntInput;
  const code = new Array<string>(MAX_DIGIT_COUNT + 1);
  code[SEPARATOR_POSITION] = SEPARATOR;

  if (codeLength > PAIR_CODE_LENGTH) {
    for (let i = MAX_DIGIT_COUNT - PAIR_CODE_LENGTH; i >= 1; i--) {
      const latDigit = latInt % GRID_ROWS;
      const lngDigit = lngInt % GRID_COLUMNS;
      const ndx = latDigit * GRID_COLUMNS + lngDigit;
      code[SEPARATOR_POSITION + 2 + i] = CODE_ALPHABET.charAt(ndx);
      latInt = Math.floor(latInt / GRID_ROWS);
      lngInt = Math.floor(lngInt / GRID_COLUMNS);
    }
  } else {
    latInt = Math.floor(latInt / Math.pow(GRID_ROWS, GRID_CODE_LENGTH));
    lngInt = Math.floor(lngInt / Math.pow(GRID_COLUMNS, GRID_CODE_LENGTH));
  }

  code[SEPARATOR_POSITION + 1] = CODE_ALPHABET.charAt(latInt % ENCODING_BASE);
  code[SEPARATOR_POSITION + 2] = CODE_ALPHABET.charAt(lngInt % ENCODING_BASE);
  latInt = Math.floor(latInt / ENCODING_BASE);
  lngInt = Math.floor(lngInt / ENCODING_BASE);

  for (let i = PAIR_CODE_LENGTH / 2 + 1; i >= 0; i -= 2) {
    code[i] = CODE_ALPHABET.charAt(latInt % ENCODING_BASE);
    code[i + 1] = CODE_ALPHABET.charAt(lngInt % ENCODING_BASE);
    latInt = Math.floor(latInt / ENCODING_BASE);
    lngInt = Math.floor(lngInt / ENCODING_BASE);
  }

  if (codeLength >= SEPARATOR_POSITION) {
    return code.slice(0, codeLength + 1).join("");
  }

  return (
    code.slice(0, codeLength).join("") +
    PADDING_CHARACTER.repeat(SEPARATOR_POSITION - codeLength) +
    SEPARATOR
  );
}

/**
 * Encodes geographic coordinates into a full Open Location Code (Plus Code).
 */
export function encodeOpenLocationCode(
  latitude: number,
  longitude: number,
  codeLength = OLC_CODE_PRECISION_NORMAL
): string {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw new Error("Latitude and longitude must be finite numbers.");
  }
  const [latInt, lngInt] = locationToIntegers(latitude, longitude);
  return encodeIntegers(latInt, lngInt, codeLength);
}

/**
 * Checks whether a string is a syntactically valid Open Location Code.
 */
export function isValidOpenLocationCode(code: string): boolean {
  if (!code || typeof code !== "string") return false;
  const sepIdx = code.indexOf(SEPARATOR);
  if (sepIdx === -1 || sepIdx !== code.lastIndexOf(SEPARATOR)) return false;
  if (code.length === 1) return false;
  if (sepIdx > SEPARATOR_POSITION || sepIdx % 2 === 1) return false;

  if (code.includes(PADDING_CHARACTER)) {
    if (sepIdx < SEPARATOR_POSITION) return false;
    if (code.startsWith(PADDING_CHARACTER)) return false;
    const padMatches = code.match(/0+/g);
    if (
      !padMatches ||
      padMatches.length > 1 ||
      padMatches[0]!.length % 2 === 1 ||
      padMatches[0]!.length > SEPARATOR_POSITION - 2
    ) {
      return false;
    }
    if (!code.endsWith(SEPARATOR)) return false;
  }

  if (code.length - sepIdx - 1 === 1) return false;

  const stripped = code.replace(/\+/g, "").replace(/0+/g, "");
  for (let i = 0; i < stripped.length; i++) {
    const ch = stripped.charAt(i).toUpperCase();
    if (!CODE_ALPHABET.includes(ch)) return false;
  }

  return true;
}

/**
 * Checks whether an Open Location Code is a full global code (not shortened).
 */
export function isFullOpenLocationCode(code: string): boolean {
  if (!isValidOpenLocationCode(code)) return false;
  const sepIdx = code.indexOf(SEPARATOR);
  if (sepIdx < SEPARATOR_POSITION) return false;

  const firstLatVal =
    CODE_ALPHABET.indexOf(code.charAt(0).toUpperCase()) * ENCODING_BASE;
  if (firstLatVal >= LATITUDE_MAX * 2) return false;

  if (code.length > 1) {
    const firstLngVal =
      CODE_ALPHABET.indexOf(code.charAt(1).toUpperCase()) * ENCODING_BASE;
    if (firstLngVal >= LONGITUDE_MAX * 2) return false;
  }

  return true;
}

/**
 * Decodes a full Open Location Code back into its SW/NE bounding box and center.
 */
export function decodeOpenLocationCode(rawCode: string): OlcCodeArea {
  if (!isFullOpenLocationCode(rawCode)) {
    throw new Error(`Passed Plus Code is not a valid full code: ${rawCode}`);
  }

  const code = rawCode.replace("+", "").replace(/0/g, "").toUpperCase();
  let normalLat = -LATITUDE_MAX * PAIR_PRECISION;
  let normalLng = -LONGITUDE_MAX * PAIR_PRECISION;
  let gridLat = 0;
  let gridLng = 0;

  let digits = Math.min(code.length, PAIR_CODE_LENGTH);
  let pv = PAIR_FIRST_PLACE_VALUE;
  for (let i = 0; i < digits; i += 2) {
    normalLat += CODE_ALPHABET.indexOf(code.charAt(i)) * pv;
    normalLng += CODE_ALPHABET.indexOf(code.charAt(i + 1)) * pv;
    if (i < digits - 2) {
      pv /= ENCODING_BASE;
    }
  }

  let latPrecision = pv / PAIR_PRECISION;
  let lngPrecision = pv / PAIR_PRECISION;

  if (code.length > PAIR_CODE_LENGTH) {
    let rowpv = GRID_LAT_FIRST_PLACE_VALUE;
    let colpv = GRID_LNG_FIRST_PLACE_VALUE;
    digits = Math.min(code.length, MAX_DIGIT_COUNT);
    for (let i = PAIR_CODE_LENGTH; i < digits; i++) {
      const digitVal = CODE_ALPHABET.indexOf(code.charAt(i));
      const row = Math.floor(digitVal / GRID_COLUMNS);
      const col = digitVal % GRID_COLUMNS;
      gridLat += row * rowpv;
      gridLng += col * colpv;
      if (i < digits - 1) {
        rowpv /= GRID_ROWS;
        colpv /= GRID_COLUMNS;
      }
    }
    latPrecision = rowpv / FINAL_LAT_PRECISION;
    lngPrecision = colpv / FINAL_LNG_PRECISION;
  }

  const latitudeLo = normalLat / PAIR_PRECISION + gridLat / FINAL_LAT_PRECISION;
  const longitudeLo = normalLng / PAIR_PRECISION + gridLng / FINAL_LNG_PRECISION;
  const latitudeHi = latitudeLo + latPrecision;
  const longitudeHi = longitudeLo + lngPrecision;

  return {
    latitudeLo,
    longitudeLo,
    latitudeHi,
    longitudeHi,
    latitudeCenter: Math.min(latitudeLo + latPrecision / 2, LATITUDE_MAX),
    longitudeCenter: Math.min(longitudeLo + lngPrecision / 2, LONGITUDE_MAX),
    codeLength: Math.min(code.length, MAX_DIGIT_COUNT),
  };
}

/**
 * Generates a full global Plus Code from validated destination coordinates,
 * choosing standard precision (10 chars, ~14m x 14m) or extra precision
 * (11 chars, ~2.8m x 3.5m) based on the precision present in the source URL
 * without manufacturing precision beyond the source.
 */
export function generatePlusCodeFromCoordinates(
  coordinates?: DestinationCoordinates
): PlusCodeResult {
  if (!coordinates) {
    return {
      supported: false,
      reason:
        "No verified destination coordinates were extracted from this URL (viewport-only coordinates are excluded).",
    };
  }

  if (
    !isValidLatitude(coordinates.lat) ||
    !isValidLongitude(coordinates.lng)
  ) {
    return {
      supported: false,
      reason: "Extracted coordinates are outside valid geographic bounds.",
    };
  }

  const minDecimals =
    coordinates.precisionDecimals ??
    Math.min(
      countDecimalPlaces(coordinates.latText),
      countDecimalPlaces(coordinates.lngText)
    );

  // Use 11-character extra precision only when source coordinates have >= 5 decimal places (~1.1 m or finer);
  // otherwise use 10-character standard precision (~13.9 m x 13.9 m at equator).
  const codeLength =
    minDecimals >= 5 ? OLC_CODE_PRECISION_EXTRA : OLC_CODE_PRECISION_NORMAL;
  const code = encodeOpenLocationCode(
    coordinates.lat,
    coordinates.lng,
    codeLength
  );

  const areaDescription =
    codeLength === OLC_CODE_PRECISION_EXTRA
      ? "~2.8 × 3.5 m grid area"
      : "~13.9 × 13.9 m grid area";

  const note =
    minDecimals < 4
      ? coordinates.precisionLabel
        ? `Encodes the supplied coordinates (${areaDescription} at equator), not a verified business. Accuracy is limited by source precision (${coordinates.precisionLabel}).`
        : `Encodes the supplied coordinates (${areaDescription} at equator), not a verified business. Accuracy is limited by source precision (${minDecimals} decimal place(s)).`
      : coordinates.precisionLabel
        ? `Encodes the supplied coordinates (${areaDescription} at equator) using ${coordinates.precisionLabel}—not a verified business or building.`
        : `Encodes the supplied coordinates (${areaDescription} at equator)—not a verified business or building.`;

  return {
    supported: true,
    code,
    codeLength,
    areaDescription,
    note,
  };
}
