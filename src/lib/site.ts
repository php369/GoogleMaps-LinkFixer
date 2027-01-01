export const SITE_NAME = "MapFix";
export const SITE_SHORT_DESCRIPTION = "Google Maps Link Fixer";
export const SITE_BRAND = "MapFix – Google Maps Link Fixer";
export const SITE_PRIMARY_DESCRIPTION =
  "An independent, free, open-source utility that resolves Google Maps short links into clean direct URLs, strips tracking and sharing parameters, converts links both ways between Google Maps and Apple Maps, and extracts verified coordinates and Plus Codes when available.";
export const GOOGLE_DISCLAIMER =
  "MapFix is an independent utility and is not affiliated with, endorsed by, or sponsored by Google LLC.";
export const INDEPENDENT_TRADEMARK_DISCLAIMER =
  "MapFix is an independent utility and is not affiliated with, endorsed by, or sponsored by Google LLC or Apple Inc.";

export const DEFAULT_SITE_URL = "https://usemapfix.com";
export const GITHUB_REPO_URL = "https://github.com/php369/GoogleMaps-LinkFixer";

export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return DEFAULT_SITE_URL;
  try {
    const parsed = new URL(raw);
    return parsed.origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export function absoluteUrl(path: string): string {
  const base = getSiteUrl();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}
