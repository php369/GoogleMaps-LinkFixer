export const SITE_NAME = "MapFix";
export const SITE_SHORT_DESCRIPTION = "Google Maps Link Fixer";
export const SITE_BRAND = "MapFix – Google Maps Link Fixer";
export const SITE_PRIMARY_DESCRIPTION =
  "An independent, free, open-source utility that resolves supported Google Maps short links and converts them into direct, shareable Google Maps URLs.";
export const GOOGLE_DISCLAIMER =
  "MapFix is an independent utility and is not affiliated with, endorsed by, or sponsored by Google LLC.";

export const DEFAULT_SITE_URL = "https://google-maps-link-fixer.vercel.app";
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
