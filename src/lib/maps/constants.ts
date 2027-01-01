import type { ErrorCode } from "./types";

export const MAX_URL_LENGTH = 2048;
export const MAX_JSON_BODY_BYTES = 4096;
export const MAX_REDIRECTS = 8;
export const REQUEST_TIMEOUT_MS = 8000;
export const MAX_RESPONSE_BYTES = 256 * 1024; // 256 KB cap on upstream HTML/redirect body

export const SHORT_MAPS_HOSTS = new Set<string>(["maps.app.goo.gl"]);
export const LEGACY_SHORT_HOSTS = new Set<string>(["goo.gl"]);
export const FULL_MAPS_HOSTS = new Set<string>([
  "google.com",
  "www.google.com",
  "maps.google.com",
]);

export const ALL_ALLOWED_HOSTS = new Set<string>([
  ...SHORT_MAPS_HOSTS,
  ...LEGACY_SHORT_HOSTS,
  ...FULL_MAPS_HOSTS,
]);

/**
 * Strictly isolated Apple Maps host allowlists. Kept separate from Google's
 * ALL_ALLOWED_HOSTS so Google short-link redirect chains can never redirect
 * outside Google domains.
 */
export const APPLE_MAPS_HOSTS = new Set<string>([
  "maps.apple.com",
  "beta.maps.apple.com",
]);
export const APPLE_SHORT_MAPS_HOSTS = new Set<string>(["maps.apple"]);
export const APPLE_ALL_ALLOWED_HOSTS = new Set<string>([
  ...APPLE_MAPS_HOSTS,
  ...APPLE_SHORT_MAPS_HOSTS,
]);

/**
 * Hostnames that indicate Google presented an access/consent interstitial
 * rather than a direct Google Maps redirect.
 */
export const GOOGLE_INTERSTITIAL_HOSTS = new Set<string>([
  "consent.google.com",
  "accounts.google.com",
  "sorry.google.com",
]);

/**
 * Query parameters added by Google Maps sharing flows or ad trackers
 * that do not carry destination semantics and can be safely stripped.
 */
export const TRACKING_QUERY_PARAMS = new Set<string>([
  "g_ep",
  "g_st",
  "entry",
  "lucs",
  "skid",
  "coh",
  "shh",
  "shs",
  "shorturl",
  "ts",
  "fbclid",
  "gclid",
  "dclid",
  "msclkid",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
]);

export const ERROR_MESSAGES: Record<
  ErrorCode,
  { message: string; suggestion: string; httpStatus: number }
> = {
  INVALID_URL: {
    message: "Please enter a valid HTTPS Google Maps or Apple Maps URL.",
    suggestion:
      "Paste the complete link starting with https:// (for example, https://maps.app.goo.gl/... or https://maps.apple.com/...).",
    httpStatus: 400,
  },
  UNSUPPORTED_DOMAIN: {
    message:
      "This doesn't appear to be a supported Google Maps or Apple Maps link.",
    suggestion:
      "MapFix accepts Google Maps links (maps.app.goo.gl, goo.gl/maps, google.com/maps, maps.google.com) and Apple Maps links (maps.apple.com, maps.apple/p/...).",
    httpStatus: 400,
  },
  NOT_A_MAPS_URL: {
    message: "This Google URL does not appear to point to Google Maps.",
    suggestion:
      "Make sure the link is a Google Maps location, search, or directions URL rather than a general Google Search or other Google service link.",
    httpStatus: 400,
  },
  SHORT_LINK_NOT_FOUND: {
    message:
      "This shortened Maps link could not be resolved. It may be expired or unavailable.",
    suggestion:
      "Check that the short link was copied completely, or open the place in Google Maps and use Share > Copy link.",
    httpStatus: 404,
  },
  GOOGLE_ACCESS_DENIED: {
    message:
      "Google Maps did not allow this automated request. Try again later or share the full location URL.",
    suggestion:
      "Open the link on your device if possible, or open Google Maps and copy the full address bar URL or use Share > Copy link.",
    httpStatus: 502,
  },
  REDIRECT_SECURITY_REJECTED: {
    message:
      "The link redirects outside the supported Google Maps domains, so we stopped processing it.",
    suggestion:
      "Verify the source of the link before opening it directly in your browser.",
    httpStatus: 422,
  },
  REDIRECT_LOOP: {
    message: "This link contains a redirect loop and cannot be resolved.",
    suggestion:
      "Open the location directly in Google Maps and generate a new share link.",
    httpStatus: 502,
  },
  TOO_MANY_REDIRECTS: {
    message:
      "This link redirected too many times before reaching a Google Maps destination.",
    suggestion:
      "Try opening the location in Google Maps and copying the full URL directly.",
    httpStatus: 502,
  },
  TIMEOUT: {
    message: "Google Maps took too long to respond. Please try again.",
    suggestion:
      "If the short link keeps timing out, open Google Maps directly and share the full location URL.",
    httpStatus: 504,
  },
  DESTINATION_UNVERIFIED: {
    message:
      "We resolved the URL, but couldn't reliably identify its destination. We haven't generated a replacement link.",
    suggestion:
      "Open the location in Google Maps, drop a pin or select the specific place, and copy the full URL from the address bar.",
    httpStatus: 422,
  },
  RATE_LIMITED: {
    message: "Too many requests. Please wait before trying again.",
    suggestion: "Wait a moment before submitting another link.",
    httpStatus: 429,
  },
  UNEXPECTED_RESPONSE: {
    message:
      "Google Maps returned an unexpected response. Please try again later.",
    suggestion:
      "If this continues, open the location in Google Maps and share the full location URL directly.",
    httpStatus: 502,
  },
  PAYLOAD_TOO_LARGE: {
    message: "The submitted request payload is too large.",
    suggestion: "Submit a single Google Maps or Apple Maps URL under 2,048 characters.",
    httpStatus: 413,
  },
  RESOLUTION_FAILED: {
    message:
      "We couldn't resolve this link. Google Maps may not be responding to automated requests. Try sharing the location directly from Google Maps or paste a different link.",
    suggestion:
      "Open Google Maps, select the place or pin, tap Share, and copy the link again.",
    httpStatus: 502,
  },
};

export const MANUAL_SHARE_INSTRUCTIONS =
  "Open Google Maps, select the place or dropped pin, tap Share > Copy link (or copy the full URL from your browser's address bar), and paste it here.";
