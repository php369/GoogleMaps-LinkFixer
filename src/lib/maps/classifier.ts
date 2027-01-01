import {
  APPLE_MAPS_HOSTS,
  APPLE_SHORT_MAPS_HOSTS,
  FULL_MAPS_HOSTS,
  LEGACY_SHORT_HOSTS,
  MAX_URL_LENGTH,
  SHORT_MAPS_HOSTS,
} from "./constants";
import { normalizeHostname } from "./security";
import type { ErrorCode, InputClassification } from "./types";

export type ValidClassification = Extract<
  InputClassification,
  | "VALID_SHORT_MAPS_URL"
  | "VALID_FULL_MAPS_URL"
  | "VALID_LEGACY_MAPS_URL"
  | "VALID_APPLE_MAPS_URL"
  | "VALID_SHORT_APPLE_MAPS_URL"
>;

export type ClassificationOutcome =
  | {
      ok: true;
      classification: ValidClassification;
      url: URL;
      normalizedHostname: string;
      detail: string;
    }
  | {
      ok: false;
      classification: InputClassification;
      normalizedHostname?: string;
      errorCode: ErrorCode;
      detail: string;
    };

const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/;

/**
 * Validates percent-encoding sequences across pathname, search, and hash so malformed
 * escapes like `%ZZ` or trailing `%` are rejected before downstream parsing.
 */
function hasMalformedPercentEncoding(url: URL): boolean {
  const segments = [url.pathname, url.search, url.hash];
  for (const segment of segments) {
    if (!segment) continue;
    // Detect any '%' not followed by exactly two hex digits
    if (/%(?![0-9A-Fa-f]{2})/.test(segment)) {
      return true;
    }
    try {
      decodeURIComponent(segment);
    } catch {
      return true;
    }
  }
  return false;
}

/**
 * Checks whether a path/query on google.com or www.google.com is genuinely a Google Maps path.
 */
export function isGoogleMapsPathOnGoogleDomain(url: URL): boolean {
  const path = url.pathname.toLowerCase();
  return path === "/maps" || path.startsWith("/maps/");
}

/**
 * Checks whether a path on maps.google.com is a supported Google Maps path.
 * maps.google.com may use `/` with query parameters (e.g. `?q=...`) or `/maps/...`.
 */
export function isValidPathOnMapsSubdomain(url: URL): boolean {
  const path = url.pathname.toLowerCase();
  if (path === "/" || path === "/maps" || path.startsWith("/maps/")) {
    return true;
  }
  return false;
}

/**
 * Checks whether a goo.gl URL is a recognizable legacy Google Maps short link.
 * Rejects non-Maps goo.gl links such as goo.gl/forms/... or goo.gl/photos/...
 */
export function isLegacyGooGlMapsPath(url: URL): boolean {
  const path = url.pathname;
  return /^\/maps\/[A-Za-z0-9_-]{2,}\/?$/.test(path);
}

/**
 * Checks whether a maps.app.goo.gl URL has a valid short token path.
 */
export function isValidShortMapsPath(url: URL): boolean {
  const path = url.pathname;
  return /^\/[A-Za-z0-9_-]{2,}\/?$/.test(path);
}

/**
 * Checks whether an Apple Maps short share URL uses the `/p/<token>` pattern.
 */
export function isValidAppleShortMapsPath(url: URL): boolean {
  return /^\/p\/[A-Za-z0-9._~-]{4,}\/?$/.test(url.pathname);
}

/**
 * Checks whether a maps.apple.com URL uses a recognized Apple Maps route
 * (classic `/` or unified `/place`, `/search`, `/directions`).
 */
export function isValidAppleMapsPath(url: URL): boolean {
  const path = url.pathname.toLowerCase().replace(/\/+$/, "") || "/";
  return (
    path === "/" ||
    path === "/place" ||
    path === "/search" ||
    path === "/directions"
  );
}

/**
 * Executes Stages 1–4 of the validation pipeline:
 * 1. Raw input validation
 * 2. URL parsing & strict syntax/scheme/port/credential/encoding validation
 * 3. Hostname normalization & allowlist verification
 * 4. Google Maps URL classification
 */
export function classifySubmittedInput(rawInput: unknown): ClassificationOutcome {
  // Stage 1: Input validation
  if (typeof rawInput !== "string") {
    return {
      ok: false,
      classification: "INVALID_URL",
      errorCode: "INVALID_URL",
      detail: "Input must be a string.",
    };
  }

  const trimmed = rawInput.trim();
  if (trimmed.length === 0) {
    return {
      ok: false,
      classification: "INVALID_URL",
      errorCode: "INVALID_URL",
      detail: "Input URL is empty.",
    };
  }

  if (trimmed.length > MAX_URL_LENGTH) {
    return {
      ok: false,
      classification: "MALFORMED_URL",
      errorCode: "INVALID_URL",
      detail: `URL exceeds maximum length of ${MAX_URL_LENGTH} characters.`,
    };
  }

  if (CONTROL_CHAR_REGEX.test(trimmed)) {
    return {
      ok: false,
      classification: "MALFORMED_URL",
      errorCode: "INVALID_URL",
      detail: "URL contains disallowed control characters.",
    };
  }

  // Stage 2: URL parsing
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      classification: "INVALID_URL",
      errorCode: "INVALID_URL",
      detail: "Input could not be parsed as a valid URL.",
    };
  }

  if (/\s/.test(trimmed)) {
    return {
      ok: false,
      classification: "MALFORMED_URL",
      errorCode: "INVALID_URL",
      detail: "URL contains unencoded whitespace.",
    };
  }

  if (parsed.username !== "" || parsed.password !== "") {
    return {
      ok: false,
      classification: "MALFORMED_URL",
      errorCode: "INVALID_URL",
      detail: "URLs containing embedded credentials are not permitted.",
    };
  }

  if (parsed.protocol !== "https:") {
    return {
      ok: false,
      classification: "INVALID_URL",
      errorCode: "INVALID_URL",
      detail: `Unsupported URL scheme "${parsed.protocol}". Only https:// URLs are accepted.`,
    };
  }

  if (parsed.port !== "" && parsed.port !== "443") {
    return {
      ok: false,
      classification: "MALFORMED_URL",
      errorCode: "INVALID_URL",
      detail: `Non-standard port "${parsed.port}" is not permitted.`,
    };
  }

  if (hasMalformedPercentEncoding(parsed)) {
    return {
      ok: false,
      classification: "MALFORMED_URL",
      errorCode: "INVALID_URL",
      detail: "URL contains malformed percent-encoding.",
    };
  }

  // Stage 3: Hostname validation
  const normalizedHostname = normalizeHostname(parsed.hostname);
  if (!normalizedHostname) {
    return {
      ok: false,
      classification: "UNSUPPORTED_DOMAIN",
      errorCode: "UNSUPPORTED_DOMAIN",
      detail: "Hostname is an IP address, empty, or uses disallowed encoding.",
    };
  }

  // Stage 4: Classification
  if (SHORT_MAPS_HOSTS.has(normalizedHostname)) {
    if (!isValidShortMapsPath(parsed)) {
      return {
        ok: false,
        classification: "MALFORMED_URL",
        normalizedHostname,
        errorCode: "INVALID_URL",
        detail: "maps.app.goo.gl URL is missing a valid short link code.",
      };
    }
    return {
      ok: true,
      classification: "VALID_SHORT_MAPS_URL",
      url: parsed,
      normalizedHostname,
      detail: "Recognized maps.app.goo.gl short link.",
    };
  }

  if (LEGACY_SHORT_HOSTS.has(normalizedHostname)) {
    if (isLegacyGooGlMapsPath(parsed)) {
      return {
        ok: true,
        classification: "VALID_LEGACY_MAPS_URL",
        url: parsed,
        normalizedHostname,
        detail: "Recognized legacy goo.gl/maps short link.",
      };
    }
    return {
      ok: false,
      classification: "NON_MAPS_GOOGLE_URL",
      normalizedHostname,
      errorCode: "NOT_A_MAPS_URL",
      detail: "goo.gl URL does not use the /maps/ legacy prefix.",
    };
  }

  if (FULL_MAPS_HOSTS.has(normalizedHostname)) {
    if (normalizedHostname === "maps.google.com") {
      if (!isValidPathOnMapsSubdomain(parsed)) {
        return {
          ok: false,
          classification: "NON_MAPS_GOOGLE_URL",
          normalizedHostname,
          errorCode: "NOT_A_MAPS_URL",
          detail: "Path on maps.google.com is not a recognized Maps route.",
        };
      }
      return {
        ok: true,
        classification: "VALID_FULL_MAPS_URL",
        url: parsed,
        normalizedHostname,
        detail: "Recognized maps.google.com full URL.",
      };
    }

    if (!isGoogleMapsPathOnGoogleDomain(parsed)) {
      return {
        ok: false,
        classification: "NON_MAPS_GOOGLE_URL",
        normalizedHostname,
        errorCode: "NOT_A_MAPS_URL",
        detail: `Path "${parsed.pathname}" on ${normalizedHostname} is not a Google Maps URL.`,
      };
    }

    return {
      ok: true,
      classification: "VALID_FULL_MAPS_URL",
      url: parsed,
      normalizedHostname,
      detail: `Recognized ${normalizedHostname}/maps full URL.`,
    };
  }

  if (APPLE_SHORT_MAPS_HOSTS.has(normalizedHostname)) {
    if (!isValidAppleShortMapsPath(parsed)) {
      return {
        ok: false,
        classification: "MALFORMED_URL",
        normalizedHostname,
        errorCode: "INVALID_URL",
        detail: "maps.apple URL is missing a valid /p/<token> short link path.",
      };
    }
    return {
      ok: true,
      classification: "VALID_SHORT_APPLE_MAPS_URL",
      url: parsed,
      normalizedHostname,
      detail: "Recognized maps.apple short link.",
    };
  }

  if (APPLE_MAPS_HOSTS.has(normalizedHostname)) {
    if (isValidAppleShortMapsPath(parsed)) {
      return {
        ok: true,
        classification: "VALID_SHORT_APPLE_MAPS_URL",
        url: parsed,
        normalizedHostname,
        detail: `Recognized ${normalizedHostname}/p/ short Apple Maps link.`,
      };
    }

    if (!isValidAppleMapsPath(parsed)) {
      return {
        ok: false,
        classification: "MALFORMED_URL",
        normalizedHostname,
        errorCode: "NOT_A_MAPS_URL",
        detail: `Path "${parsed.pathname}" on ${normalizedHostname} is not a recognized Apple Maps route.`,
      };
    }

    return {
      ok: true,
      classification: "VALID_APPLE_MAPS_URL",
      url: parsed,
      normalizedHostname,
      detail: `Recognized ${normalizedHostname} Apple Maps URL.`,
    };
  }

  return {
    ok: false,
    classification: "UNSUPPORTED_DOMAIN",
    normalizedHostname,
    errorCode: "UNSUPPORTED_DOMAIN",
    detail: `Hostname "${normalizedHostname}" is not an allowed Google Maps or Apple Maps domain.`,
  };
}
