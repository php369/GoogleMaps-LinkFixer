import { generateAppleMapsUrl } from "./apple-maps";
import {
  buildGoogleMapsUrlFromAppleDestination,
  cleanAppleMapsSourceUrl,
  inspectAppleMapsDestination,
  inspectAppleMapsDestinationDetailed,
  verifyConvertedGoogleMapsOutput,
} from "./apple-maps-input";
import {
  classifySubmittedInput,
  isGoogleMapsPathOnGoogleDomain,
  isLegacyGooGlMapsPath,
  isValidAppleMapsPath,
  isValidAppleShortMapsPath,
  isValidPathOnMapsSubdomain,
  isValidShortMapsPath,
} from "./classifier";
import {
  ALL_ALLOWED_HOSTS,
  APPLE_ALL_ALLOWED_HOSTS,
  APPLE_MAPS_HOSTS,
  APPLE_SHORT_MAPS_HOSTS,
  ERROR_MESSAGES,
  FULL_MAPS_HOSTS,
  GOOGLE_INTERSTITIAL_HOSTS,
  LEGACY_SHORT_HOSTS,
  MAX_REDIRECTS,
  REQUEST_TIMEOUT_MS,
  SHORT_MAPS_HOSTS,
} from "./constants";
import {
  buildDirectMapsUrl,
  inspectMapsDestination,
  inspectMapsDestinationDetailed,
  verifyDirectOutput,
} from "./destination";
import { generatePlusCodeFromCoordinates } from "./plus-code";
import {
  normalizeHostname,
  safePinnedHttpsGet,
  SecurityValidationError,
} from "./security";
import type {
  ErrorCode,
  FixErrorResult,
  FixResult,
  InputClassification,
  PipelineStageResult,
  SafeHttpFetcher,
} from "./types";

export interface ResolveOptions {
  fetcher?: SafeHttpFetcher;
  timeoutMs?: number;
  maxRedirects?: number;
}

function buildErrorResult(
  classification: InputClassification,
  code: ErrorCode,
  stages: PipelineStageResult[],
  customDetail?: string
): FixErrorResult {
  const meta = ERROR_MESSAGES[code];
  return {
    success: false,
    classification,
    error: {
      code,
      message: meta.message,
      suggestion: customDetail ?? meta.suggestion,
    },
    stages,
  };
}

function isInterstitialBody(body: string): "captcha" | "consent" | null {
  const lower = body.toLowerCase();
  if (
    lower.includes("unusual traffic") ||
    lower.includes("g-recaptcha") ||
    lower.includes("recaptcha/api") ||
    lower.includes("/sorry/index") ||
    lower.includes("our systems have detected")
  ) {
    return "captcha";
  }
  if (
    lower.includes("consent.google.com") ||
    lower.includes("before you continue to google")
  ) {
    return "consent";
  }
  return null;
}

/**
 * Validates a redirect target URL during short-link resolution (Stage 6).
 */
function validateRedirectTarget(
  locationHeader: string,
  baseUrl: URL
):
  | { ok: true; nextUrl: URL; isShortener: boolean; isInterstitial: false }
  | { ok: false; code: ErrorCode; detail: string } {
  let nextUrl: URL;
  try {
    nextUrl = new URL(locationHeader, baseUrl);
  } catch {
    return {
      ok: false,
      code: "UNEXPECTED_RESPONSE",
      detail: "Redirect Location header was not a valid URL.",
    };
  }

  if (nextUrl.username !== "" || nextUrl.password !== "") {
    return {
      ok: false,
      code: "REDIRECT_SECURITY_REJECTED",
      detail: "Redirect target contained embedded credentials.",
    };
  }

  if (nextUrl.protocol !== "https:") {
    return {
      ok: false,
      code: "REDIRECT_SECURITY_REJECTED",
      detail: "Redirect target attempted to downgrade to a non-HTTPS scheme.",
    };
  }

  if (nextUrl.port !== "" && nextUrl.port !== "443") {
    return {
      ok: false,
      code: "REDIRECT_SECURITY_REJECTED",
      detail: "Redirect target specified a non-standard port.",
    };
  }

  const hostname = normalizeHostname(nextUrl.hostname);
  if (!hostname) {
    return {
      ok: false,
      code: "REDIRECT_SECURITY_REJECTED",
      detail: "Redirect target hostname is an IP literal or invalid.",
    };
  }

  if (
    GOOGLE_INTERSTITIAL_HOSTS.has(hostname) ||
    ((hostname === "google.com" || hostname === "www.google.com") &&
      nextUrl.pathname.toLowerCase().startsWith("/sorry"))
  ) {
    return {
      ok: false,
      code: "GOOGLE_ACCESS_DENIED",
      detail:
        "Google redirected to a consent, sign-in, or anti-bot verification page.",
    };
  }

  if (!ALL_ALLOWED_HOSTS.has(hostname)) {
    return {
      ok: false,
      code: "REDIRECT_SECURITY_REJECTED",
      detail: `Redirect pointed outside allowed Google Maps hosts (${hostname}).`,
    };
  }

  if (SHORT_MAPS_HOSTS.has(hostname)) {
    if (!isValidShortMapsPath(nextUrl)) {
      return {
        ok: false,
        code: "UNEXPECTED_RESPONSE",
        detail: "Redirect pointed to an invalid maps.app.goo.gl path.",
      };
    }
    return { ok: true, nextUrl, isShortener: true, isInterstitial: false };
  }

  if (LEGACY_SHORT_HOSTS.has(hostname)) {
    if (!isLegacyGooGlMapsPath(nextUrl)) {
      return {
        ok: false,
        code: "REDIRECT_SECURITY_REJECTED",
        detail: "Redirect pointed to a non-Maps goo.gl path.",
      };
    }
    return { ok: true, nextUrl, isShortener: true, isInterstitial: false };
  }

  if (FULL_MAPS_HOSTS.has(hostname)) {
    const isValidFull =
      hostname === "maps.google.com"
        ? isValidPathOnMapsSubdomain(nextUrl)
        : isGoogleMapsPathOnGoogleDomain(nextUrl);

    if (!isValidFull) {
      return {
        ok: false,
        code: "REDIRECT_SECURITY_REJECTED",
        detail: "Redirect pointed to a non-Maps Google URL.",
      };
    }

    return { ok: true, nextUrl, isShortener: false, isInterstitial: false };
  }

  return {
    ok: false,
    code: "REDIRECT_SECURITY_REJECTED",
    detail: "Redirect target failed allowlist check.",
  };
}

/**
 * Validates a redirect target during Apple Maps short-link resolution.
 * Strictly isolated to APPLE_ALL_ALLOWED_HOSTS.
 */
function validateAppleRedirectTarget(
  locationHeader: string,
  baseUrl: URL
):
  | { ok: true; nextUrl: URL; isShortener: boolean }
  | { ok: false; code: ErrorCode; detail: string } {
  let nextUrl: URL;
  try {
    nextUrl = new URL(locationHeader, baseUrl);
  } catch {
    return {
      ok: false,
      code: "UNEXPECTED_RESPONSE",
      detail: "Redirect Location header was not a valid URL.",
    };
  }

  if (nextUrl.username !== "" || nextUrl.password !== "") {
    return {
      ok: false,
      code: "REDIRECT_SECURITY_REJECTED",
      detail: "Redirect target contained embedded credentials.",
    };
  }

  if (nextUrl.protocol !== "https:") {
    return {
      ok: false,
      code: "REDIRECT_SECURITY_REJECTED",
      detail: "Redirect target attempted to downgrade to a non-HTTPS scheme.",
    };
  }

  if (nextUrl.port !== "" && nextUrl.port !== "443") {
    return {
      ok: false,
      code: "REDIRECT_SECURITY_REJECTED",
      detail: "Redirect target specified a non-standard port.",
    };
  }

  const hostname = normalizeHostname(nextUrl.hostname);
  if (!hostname || !APPLE_ALL_ALLOWED_HOSTS.has(hostname)) {
    return {
      ok: false,
      code: "REDIRECT_SECURITY_REJECTED",
      detail: `Redirect pointed outside allowed Apple Maps hosts (${hostname ?? "invalid"}).`,
    };
  }

  if (APPLE_SHORT_MAPS_HOSTS.has(hostname)) {
    if (!isValidAppleShortMapsPath(nextUrl)) {
      return {
        ok: false,
        code: "REDIRECT_SECURITY_REJECTED",
        detail: "Redirect pointed to an invalid maps.apple path.",
      };
    }
    return { ok: true, nextUrl, isShortener: true };
  }

  if (APPLE_MAPS_HOSTS.has(hostname)) {
    if (isValidAppleShortMapsPath(nextUrl)) {
      return { ok: true, nextUrl, isShortener: true };
    }
    if (!isValidAppleMapsPath(nextUrl)) {
      return {
        ok: false,
        code: "REDIRECT_SECURITY_REJECTED",
        detail: "Redirect pointed to a non-Maps Apple URL.",
      };
    }
    return { ok: true, nextUrl, isShortener: false };
  }

  return {
    ok: false,
    code: "REDIRECT_SECURITY_REJECTED",
    detail: "Redirect target failed Apple Maps allowlist check.",
  };
}

const APPLE_SHORT_LINK_UNCONVERTIBLE_SUGGESTION =
  "Apple Maps short links (maps.apple/p/...) use Apple-only Place IDs that do not expose coordinates or an address directly. Open the place in Apple Maps, copy the full address or coordinates, or share a full maps.apple.com link with coordinates/address instead.";

const APPLE_PLACE_ID_ONLY_SUGGESTION =
  "This Apple Maps link only contains an Apple-specific Place ID (place-id or auid) without coordinates, a place name, or an address. Apple Place IDs cannot be translated directly to Google Maps—share the address or coordinates instead.";

const APPLE_VIEWPORT_ONLY_SUGGESTION =
  "This Apple Maps link only contains a map search center (center or sll) without a pinned destination or search query, so we did not fabricate a Google Maps pin.";

type AppleMapsClassification =
  | "VALID_APPLE_MAPS_URL"
  | "VALID_SHORT_APPLE_MAPS_URL";

async function resolveAppleMapsInput(
  classified: {
    url: URL;
    classification: AppleMapsClassification;
  },
  stages: PipelineStageResult[],
  options: ResolveOptions
): Promise<FixResult> {
  const fetcher: SafeHttpFetcher =
    options.fetcher ??
    ((url, signal) =>
      safePinnedHttpsGet(url, signal, undefined, APPLE_ALL_ALLOWED_HOSTS));
  const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
  const maxRedirects = options.maxRedirects ?? MAX_REDIRECTS;

  const originalUrl = classified.url.toString();
  let resolvedUrl = classified.url;
  let redirectCount = 0;

  const isShortAppleLink =
    classified.classification === "VALID_SHORT_APPLE_MAPS_URL";

  if (isShortAppleLink) {
    const visited = new Set<string>([resolvedUrl.toString()]);
    let currentUrl = resolvedUrl;
    let resolvedDestinationUrl: URL | null = null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      for (let hop = 0; hop <= maxRedirects; hop++) {
        let response;
        try {
          response = await fetcher(currentUrl, controller.signal);
        } catch (err) {
          if (err instanceof SecurityValidationError) {
            stages.push({
              stage: "short_link_resolution",
              passed: false,
              detail: err.message,
            });
            return buildErrorResult("UNRESOLVABLE_SHORT_LINK", err.code, stages);
          }
          const isAbort =
            err instanceof Error &&
            (err.name === "AbortError" ||
              err.message.toLowerCase().includes("timeout"));
          stages.push({
            stage: "short_link_resolution",
            passed: false,
            detail: isAbort ? "Request timed out." : "Network fetch failed.",
          });
          return buildErrorResult(
            "UNRESOLVABLE_SHORT_LINK",
            isAbort ? "TIMEOUT" : "RESOLUTION_FAILED",
            stages
          );
        }

        const { status, headers } = response;

        if (status >= 300 && status < 400) {
          const rawLocation = headers["location"];
          const locationHeader = Array.isArray(rawLocation)
            ? rawLocation[0]
            : rawLocation;

          if (!locationHeader || !locationHeader.trim()) {
            stages.push({
              stage: "redirect_validation",
              passed: false,
              detail: "Redirect response missing Location header.",
            });
            return buildErrorResult(
              "UNRESOLVABLE_SHORT_LINK",
              "UNEXPECTED_RESPONSE",
              stages
            );
          }

          if (hop >= maxRedirects) {
            stages.push({
              stage: "redirect_validation",
              passed: false,
              detail: `Exceeded maximum redirect count (${maxRedirects}).`,
            });
            return buildErrorResult(
              "UNRESOLVABLE_SHORT_LINK",
              "TOO_MANY_REDIRECTS",
              stages
            );
          }

          const check = validateAppleRedirectTarget(
            locationHeader.trim(),
            currentUrl
          );
          if (!check.ok) {
            stages.push({
              stage: "redirect_validation",
              passed: false,
              detail: check.detail,
            });
            return buildErrorResult("UNRESOLVABLE_SHORT_LINK", check.code, stages);
          }

          const nextUrlStr = check.nextUrl.toString();
          if (visited.has(nextUrlStr)) {
            stages.push({
              stage: "redirect_validation",
              passed: false,
              detail: "Redirect loop detected.",
            });
            return buildErrorResult(
              "UNRESOLVABLE_SHORT_LINK",
              "REDIRECT_LOOP",
              stages
            );
          }

          visited.add(nextUrlStr);
          redirectCount += 1;
          currentUrl = check.nextUrl;

          if (
            !check.isShortener &&
            inspectAppleMapsDestination(currentUrl) !== null
          ) {
            resolvedDestinationUrl = currentUrl;
            break;
          }

          continue;
        }

        if (status === 404 || status === 410) {
          stages.push({
            stage: "short_link_resolution",
            passed: false,
            detail: `Apple Maps short link returned HTTP ${status}.`,
          });
          return buildErrorResult(
            "UNRESOLVABLE_SHORT_LINK",
            "SHORT_LINK_NOT_FOUND",
            stages
          );
        }

        if (status >= 200 && status < 300) {
          const host = normalizeHostname(currentUrl.hostname);
          if (
            host &&
            APPLE_MAPS_HOSTS.has(host) &&
            !isValidAppleShortMapsPath(currentUrl)
          ) {
            resolvedDestinationUrl = currentUrl;
            break;
          }

          stages.push({
            stage: "short_link_resolution",
            passed: false,
            detail:
              "Apple Maps short link returned an opaque web page without redirecting to coordinates or an address.",
          });
          return buildErrorResult(
            "UNVERIFIED_DESTINATION",
            "DESTINATION_UNVERIFIED",
            stages,
            APPLE_SHORT_LINK_UNCONVERTIBLE_SUGGESTION
          );
        }

        stages.push({
          stage: "short_link_resolution",
          passed: false,
          detail: `Upstream returned unexpected HTTP status ${status}.`,
        });
        return buildErrorResult(
          "UNRESOLVABLE_SHORT_LINK",
          "UNEXPECTED_RESPONSE",
          stages
        );
      }
    } finally {
      clearTimeout(timer);
    }

    if (!resolvedDestinationUrl) {
      stages.push({
        stage: "short_link_resolution",
        passed: false,
        detail:
          "Apple Maps short link did not resolve to a convertible Apple Maps destination.",
      });
      return buildErrorResult(
        "UNVERIFIED_DESTINATION",
        "DESTINATION_UNVERIFIED",
        stages,
        APPLE_SHORT_LINK_UNCONVERTIBLE_SUGGESTION
      );
    }

    resolvedUrl = resolvedDestinationUrl;
    stages.push(
      {
        stage: "short_link_resolution",
        passed: true,
        detail: `Resolved Apple Maps short link in ${redirectCount} hop(s).`,
      },
      { stage: "redirect_validation", passed: true }
    );
  } else {
    stages.push(
      {
        stage: "short_link_resolution",
        passed: true,
        detail: "Skipped (input is already a full Apple Maps URL).",
      },
      { stage: "redirect_validation", passed: true }
    );
  }

  const inspected = inspectAppleMapsDestinationDetailed(resolvedUrl);
  if (!inspected.ok) {
    if (inspected.reason === "invalid_coordinates") {
      stages.push({
        stage: "destination_validation",
        passed: false,
        detail:
          "Coordinates are outside valid latitude (-90..90) or longitude (-180..180) bounds.",
      });
      return buildErrorResult(
        "INVALID_URL",
        "INVALID_URL",
        stages,
        "Latitude must be between -90 and 90, and longitude must be between -180 and 180."
      );
    }

    const customSuggestion =
      inspected.reason === "apple_place_id_only"
        ? APPLE_PLACE_ID_ONLY_SUGGESTION
        : inspected.reason === "viewport_only"
          ? APPLE_VIEWPORT_ONLY_SUGGESTION
          : undefined;

    stages.push({
      stage: "destination_validation",
      passed: false,
      detail: `Apple Maps URL could not be converted (${inspected.reason}).`,
    });
    return buildErrorResult(
      "UNVERIFIED_DESTINATION",
      "DESTINATION_UNVERIFIED",
      stages,
      customSuggestion
    );
  }

  const extracted = inspected.extracted;
  const { cleanedUrl, strippedTrackingParams } =
    cleanAppleMapsSourceUrl(resolvedUrl);
  extracted.strippedTrackingParams = strippedTrackingParams;

  stages.push(
    {
      stage: "destination_validation",
      passed: true,
      detail: extracted.verificationStatus,
    },
    {
      stage: "destination_identification",
      passed: true,
      detail: extracted.type,
    }
  );

  const directUrl = buildGoogleMapsUrlFromAppleDestination(extracted);
  if (!directUrl) {
    stages.push({
      stage: "direct_url_generation",
      passed: false,
      detail: "Unable to build a Google Maps URL from this Apple Maps link.",
    });
    return buildErrorResult(
      "UNVERIFIED_DESTINATION",
      "DESTINATION_UNVERIFIED",
      stages
    );
  }

  stages.push({
    stage: "direct_url_generation",
    passed: true,
    detail: "Generated direct Google Maps URL from Apple Maps destination.",
  });

  if (!verifyConvertedGoogleMapsOutput(directUrl, extracted)) {
    stages.push({
      stage: "output_verification",
      passed: false,
      detail: "Generated Google Maps URL failed final structural verification.",
    });
    return buildErrorResult(
      "UNVERIFIED_DESTINATION",
      "DESTINATION_UNVERIFIED",
      stages
    );
  }

  stages.push({ stage: "output_verification", passed: true });

  const plusCode = generatePlusCodeFromCoordinates(extracted.coordinates);
  const appleKind: "place" | "search" | "directions" =
    extracted.type === "directions"
      ? "directions"
      : extracted.type === "search"
        ? "search"
        : "place";

  return {
    success: true,
    sourceProvider: "apple",
    classification: classified.classification,
    resolutionKind: isShortAppleLink ? "resolved" : "direct",
    originalUrl,
    resolvedUrl: resolvedUrl.toString(),
    directUrl,
    destinationType: extracted.type,
    verificationStatus: extracted.verificationStatus,
    placeVerificationNote: extracted.placeVerificationNote,
    extracted,
    appleMaps: {
      supported: true,
      url: cleanedUrl,
      kind: appleKind,
      note: "Cleaned original Apple Maps link preserved for reference.",
    },
    plusCode,
    redirectCount,
    stages,
  };
}

/**
 * Full 10-stage Google Maps URL validation and resolution pipeline.
 */
export async function resolveGoogleMapsLink(
  rawInput: unknown,
  options: ResolveOptions = {}
): Promise<FixResult> {
  const stages: PipelineStageResult[] = [];
  const fetcher: SafeHttpFetcher =
    options.fetcher ?? ((url, signal) => safePinnedHttpsGet(url, signal));
  const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
  const maxRedirects = options.maxRedirects ?? MAX_REDIRECTS;

  // Stages 1–4: Input validation, URL parsing, hostname validation, classification
  const classified = classifySubmittedInput(rawInput);
  if (!classified.ok) {
    stages.push({
      stage: "classification",
      passed: false,
      detail: classified.detail,
    });
    return buildErrorResult(
      classified.classification,
      classified.errorCode,
      stages
    );
  }

  stages.push(
    { stage: "input_validation", passed: true },
    { stage: "url_parsing", passed: true },
    {
      stage: "hostname_validation",
      passed: true,
      detail: classified.normalizedHostname,
    },
    {
      stage: "classification",
      passed: true,
      detail: classified.classification,
    }
  );

  // Branch cleanly for Apple Maps inputs (kept isolated from Google's redirect allowlist)
  if (
    classified.classification === "VALID_APPLE_MAPS_URL" ||
    classified.classification === "VALID_SHORT_APPLE_MAPS_URL"
  ) {
    return resolveAppleMapsInput(
      { url: classified.url, classification: classified.classification },
      stages,
      options
    );
  }

  const originalUrl = classified.url.toString();
  let resolvedUrl = classified.url;
  let redirectCount = 0;

  const isShortLink =
    classified.classification === "VALID_SHORT_MAPS_URL" ||
    classified.classification === "VALID_LEGACY_MAPS_URL";

  // Stages 5–6: Short-link resolution and redirect-chain validation (when applicable)
  if (isShortLink) {
    const visited = new Set<string>([resolvedUrl.toString()]);
    let currentUrl = resolvedUrl;
    let resolvedDestinationUrl: URL | null = null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      for (let hop = 0; hop <= maxRedirects; hop++) {
        let response;
        try {
          response = await fetcher(currentUrl, controller.signal);
        } catch (err) {
          if (err instanceof SecurityValidationError) {
            stages.push({
              stage: "short_link_resolution",
              passed: false,
              detail: err.message,
            });
            return buildErrorResult("UNRESOLVABLE_SHORT_LINK", err.code, stages);
          }
          const isAbort =
            err instanceof Error &&
            (err.name === "AbortError" ||
              err.message.toLowerCase().includes("timeout"));
          stages.push({
            stage: "short_link_resolution",
            passed: false,
            detail: isAbort ? "Request timed out." : "Network fetch failed.",
          });
          return buildErrorResult(
            "UNRESOLVABLE_SHORT_LINK",
            isAbort ? "TIMEOUT" : "RESOLUTION_FAILED",
            stages
          );
        }

        const { status, headers, body } = response;

        if (status >= 300 && status < 400) {
          const rawLocation = headers["location"];
          const locationHeader = Array.isArray(rawLocation)
            ? rawLocation[0]
            : rawLocation;

          if (!locationHeader || !locationHeader.trim()) {
            stages.push({
              stage: "redirect_validation",
              passed: false,
              detail: "Redirect response missing Location header.",
            });
            return buildErrorResult(
              "UNRESOLVABLE_SHORT_LINK",
              "UNEXPECTED_RESPONSE",
              stages
            );
          }

          if (hop >= maxRedirects) {
            stages.push({
              stage: "redirect_validation",
              passed: false,
              detail: `Exceeded maximum redirect count (${maxRedirects}).`,
            });
            return buildErrorResult(
              "UNRESOLVABLE_SHORT_LINK",
              "TOO_MANY_REDIRECTS",
              stages
            );
          }

          const check = validateRedirectTarget(
            locationHeader.trim(),
            currentUrl
          );
          if (!check.ok) {
            stages.push({
              stage: "redirect_validation",
              passed: false,
              detail: check.detail,
            });
            return buildErrorResult("UNRESOLVABLE_SHORT_LINK", check.code, stages);
          }

          const nextUrlStr = check.nextUrl.toString();
          if (visited.has(nextUrlStr)) {
            stages.push({
              stage: "redirect_validation",
              passed: false,
              detail: "Redirect loop detected.",
            });
            return buildErrorResult(
              "UNRESOLVABLE_SHORT_LINK",
              "REDIRECT_LOOP",
              stages
            );
          }

          visited.add(nextUrlStr);
          redirectCount += 1;
          currentUrl = check.nextUrl;

          // If the redirect already landed on a full Google Maps URL with an
          // identifiable destination, accept it directly without risking a
          // bot/consent wall on the full Maps web app.
          if (!check.isShortener && inspectMapsDestination(currentUrl) !== null) {
            resolvedDestinationUrl = currentUrl;
            break;
          }

          continue;
        }

        if (status === 404 || status === 410) {
          stages.push({
            stage: "short_link_resolution",
            passed: false,
            detail: `Short link returned HTTP ${status}.`,
          });
          return buildErrorResult(
            "UNRESOLVABLE_SHORT_LINK",
            "SHORT_LINK_NOT_FOUND",
            stages
          );
        }

        if (status === 403 || status === 429) {
          stages.push({
            stage: "short_link_resolution",
            passed: false,
            detail: `Upstream returned HTTP ${status}.`,
          });
          return buildErrorResult(
            "UNRESOLVABLE_SHORT_LINK",
            "GOOGLE_ACCESS_DENIED",
            stages
          );
        }

        if (status >= 200 && status < 300) {
          const interstitial = isInterstitialBody(body);
          if (interstitial !== null) {
            stages.push({
              stage: "short_link_resolution",
              passed: false,
              detail: `Google returned a ${interstitial} interstitial instead of a redirect.`,
            });
            return buildErrorResult(
              "UNRESOLVABLE_SHORT_LINK",
              "GOOGLE_ACCESS_DENIED",
              stages
            );
          }

          // If we already followed a redirect onto a full Maps URL that returned 200
          const host = normalizeHostname(currentUrl.hostname);
          if (host && FULL_MAPS_HOSTS.has(host)) {
            resolvedDestinationUrl = currentUrl;
            break;
          }

          // A shortener URL returned HTTP 200 HTML instead of a 3xx redirect
          stages.push({
            stage: "short_link_resolution",
            passed: false,
            detail:
              "Shortener endpoint returned HTML content instead of an HTTP redirect.",
          });
          return buildErrorResult(
            "UNRESOLVABLE_SHORT_LINK",
            "UNEXPECTED_RESPONSE",
            stages
          );
        }

        stages.push({
          stage: "short_link_resolution",
          passed: false,
          detail: `Upstream returned unexpected HTTP status ${status}.`,
        });
        return buildErrorResult(
          "UNRESOLVABLE_SHORT_LINK",
          "UNEXPECTED_RESPONSE",
          stages
        );
      }
    } finally {
      clearTimeout(timer);
    }

    if (!resolvedDestinationUrl) {
      stages.push({
        stage: "short_link_resolution",
        passed: false,
        detail: "Short link did not resolve to a full Google Maps destination.",
      });
      return buildErrorResult(
        "UNRESOLVABLE_SHORT_LINK",
        "DESTINATION_UNVERIFIED",
        stages
      );
    }

    resolvedUrl = resolvedDestinationUrl;
    stages.push(
      {
        stage: "short_link_resolution",
        passed: true,
        detail: `Resolved in ${redirectCount} hop(s).`,
      },
      { stage: "redirect_validation", passed: true }
    );
  } else {
    stages.push(
      {
        stage: "short_link_resolution",
        passed: true,
        detail: "Skipped (input is already a full Google Maps URL).",
      },
      { stage: "redirect_validation", passed: true }
    );
  }

  // Stages 7–8: Final destination validation & destination-type identification
  const inspected = inspectMapsDestinationDetailed(resolvedUrl);
  if (!inspected.ok) {
    const isBadCoords = inspected.reason === "invalid_coordinates";
    stages.push({
      stage: "destination_validation",
      passed: false,
      detail: isBadCoords
        ? "Coordinates are outside valid latitude (-90..90) or longitude (-180..180) bounds."
        : "URL points to Google Maps host, but no verifiable destination could be identified.",
    });
    return buildErrorResult(
      isBadCoords ? "INVALID_URL" : "UNVERIFIED_DESTINATION",
      isBadCoords ? "INVALID_URL" : "DESTINATION_UNVERIFIED",
      stages,
      isBadCoords
        ? "Latitude must be between -90 and 90, and longitude must be between -180 and 180."
        : undefined
    );
  }
  const extracted = inspected.extracted;

  stages.push(
    {
      stage: "destination_validation",
      passed: true,
      detail: extracted.verificationStatus,
    },
    {
      stage: "destination_identification",
      passed: true,
      detail: extracted.type,
    }
  );

  // Stage 9: Direct URL generation
  const { directUrl, strippedTrackingParams } = buildDirectMapsUrl(
    resolvedUrl,
    extracted
  );
  extracted.strippedTrackingParams = strippedTrackingParams;

  stages.push({
    stage: "direct_url_generation",
    passed: true,
    detail:
      strippedTrackingParams.length > 0
        ? `Cleaned ${strippedTrackingParams.length} tracking parameter(s).`
        : "Preserved clean destination URL.",
  });

  // Stage 10: Final output verification
  const outputValid = verifyDirectOutput(directUrl, extracted.type);
  if (!outputValid) {
    stages.push({
      stage: "output_verification",
      passed: false,
      detail: "Generated direct URL failed final structural verification.",
    });
    return buildErrorResult(
      "UNVERIFIED_DESTINATION",
      "DESTINATION_UNVERIFIED",
      stages
    );
  }

  stages.push({ stage: "output_verification", passed: true });

  const appleMaps = generateAppleMapsUrl(extracted);
  const plusCode = generatePlusCodeFromCoordinates(extracted.coordinates);

  return {
    success: true,
    sourceProvider: "google",
    classification: classified.classification,
    resolutionKind: isShortLink ? "resolved" : "direct",
    originalUrl,
    resolvedUrl: resolvedUrl.toString(),
    directUrl,
    destinationType: extracted.type,
    verificationStatus: extracted.verificationStatus,
    placeVerificationNote: extracted.placeVerificationNote,
    extracted,
    appleMaps,
    plusCode,
    redirectCount,
    stages,
  };
}
