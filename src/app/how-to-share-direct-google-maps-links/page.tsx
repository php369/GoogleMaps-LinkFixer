import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MapLinkFixer } from "@/components/MapLinkFixer";
import { SITE_BRAND } from "@/lib/site";

const TITLE = "How to Convert and Share Direct Google Maps Links";
const DESCRIPTION =
  "Learn how to convert a Google Maps short link into a direct URL, get an Apple Maps alternative when supported, and share places, pins, and directions.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: "/how-to-share-direct-google-maps-links",
  },
  openGraph: {
    type: "article",
    title: `${TITLE} | ${SITE_BRAND}`,
    description: DESCRIPTION,
    url: "/how-to-share-direct-google-maps-links",
  },
  twitter: {
    card: "summary_large_image",
    title: `${TITLE} | ${SITE_BRAND}`,
    description: DESCRIPTION,
  },
};

export default function HowToShareDirectPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent)] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to MapFix – Google Maps Link Fixer</span>
      </Link>

      <article className="mt-6 space-y-8">
        <header className="space-y-3">
          <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            How to Share Direct Google Maps Links
          </h1>
          <p className="text-base leading-relaxed text-[var(--text-secondary)]">
            Direct Google Maps URLs encode the place name, coordinates, Place
            ID, or directions right inside the web address. Unlike shorteners,
            they do not depend on an extra redirect server—making them ideal
            for websites, calendar invites, delivery instructions, and travel
            notes.
          </p>
        </header>

        <section aria-label="Interactive Google Maps link fixer">
          <MapLinkFixer variant="compact" />
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            1. Sharing a place (preserving Place IDs)
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            When you search for a business or landmark in Google Maps, its
            direct URL typically uses{" "}
            <code className="font-mono">/maps/place/...</code> or includes a{" "}
            <code className="font-mono">query_place_id</code> /{" "}
            <code className="font-mono">ftid</code> parameter. Keeping those
            identifiers ensures the recipient opens the exact listing with
            hours, entrance details, and reviews rather than a generic text
            search.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            2. Sharing a dropped pin (coordinates)
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            For trailheads, parking spots, or rural meeting points without a
            street address, click or long-press the map to drop a pin. Google
            Maps generates either coordinate parameters (such as{" "}
            <code className="font-mono">?q=lat,lng</code>) or a{" "}
            <code className="font-mono">/maps/place/</code> URL with DMS
            coordinates. MapFix detects dropped pins and preserves exact
            latitude and longitude—including edge coordinates like{" "}
            <code className="font-mono">0,0</code>—without converting them into
            an unrelated place search.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            3. Sharing directions and routes
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            After planning a route in Google Maps, the URL uses{" "}
            <code className="font-mono">/maps/dir/...</code> along with origin,
            destination, and travel-mode parameters (such as{" "}
            <code className="font-mono">travelmode=driving</code> or{" "}
            <code className="font-mono">transit</code>). When sharing routes,
            always verify the destination and travel mode remain in the URL so
            it opens directly into turn-by-turn navigation.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            4. Copying a full URL from desktop vs. converting mobile short links
          </h2>
          <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[var(--text-secondary)]">
            <li>
              <strong className="text-[var(--text-primary)]">
                On desktop:
              </strong>{" "}
              Select your place, pin, or route on{" "}
              <code className="font-mono">www.google.com/maps</code>, wait for
              the address bar to update, and copy the full URL directly (or run
              it through MapFix to strip tracking and sharing parameters like{" "}
              <code className="font-mono">g_ep</code>,{" "}
              <code className="font-mono">entry</code>,{" "}
              <code className="font-mono">shh</code>,{" "}
              <code className="font-mono">utm_*</code>,{" "}
              <code className="font-mono">fbclid</code>, and{" "}
              <code className="font-mono">gclid</code>).
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                On iPhone or Android:
              </strong>{" "}
              Tap <strong className="text-[var(--text-primary)]">Share &rarr; Copy link</strong>{" "}
              to copy the <code className="font-mono">maps.app.goo.gl</code>{" "}
              short link, paste it into MapFix above, and copy either the direct
              Google Maps link or, when available, the Apple Maps alternative.
            </li>
          </ol>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            5. Sharing across Google Maps and Apple Maps
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            When sufficient destination data is present in the URL, MapFix
            generates an Apple Maps place, search, or directions link using the
            extracted coordinates, place name, address, query, or route.
            Coordinate-only links preserve exact latitude and longitude as a
            coordinate pin (and Plus Code) without claiming a named business.
            Google-specific Place IDs and map-center-only URLs cannot be mapped
            directly to Apple Maps pins, and Apple Maps may display different
            business details or search results than Google Maps.
          </p>
        </section>

        <nav
          aria-label="Related guides"
          className="border-t border-[var(--border-subtle)] pt-6 text-sm"
        >
          <p className="font-semibold text-[var(--text-primary)]">
            Related articles
          </p>
          <ul className="mt-2 space-y-1.5">
            <li>
              <Link
                href="/how-to-fix-google-maps-links"
                className="text-[var(--accent)] hover:underline"
              >
                How to fix Google Maps short links
              </Link>
            </li>
            <li>
              <Link
                href="/why-google-maps-links-are-not-opening"
                className="text-[var(--accent)] hover:underline"
              >
                Why Google Maps links are not opening
              </Link>
            </li>
          </ul>
        </nav>
      </article>
    </div>
  );
}
