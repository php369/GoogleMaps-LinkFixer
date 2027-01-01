import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MapLinkFixer } from "@/components/MapLinkFixer";
import { INDEPENDENT_TRADEMARK_DISCLAIMER, SITE_BRAND } from "@/lib/site";

const TITLE = "Terms of Use";
const DESCRIPTION =
  "Terms of Use for MapFix – Google Maps Link Fixer, an independent open-source Google Maps short link resolver, Apple Maps alternative generator, and URL converter.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: "/terms",
  },
  openGraph: {
    type: "website",
    title: `${TITLE} | ${SITE_BRAND}`,
    description: DESCRIPTION,
    url: "/terms",
  },
  twitter: {
    card: "summary_large_image",
    title: `${TITLE} | ${SITE_BRAND}`,
    description: DESCRIPTION,
  },
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent)] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to {SITE_BRAND}</span>
      </Link>

      <article className="mt-6 space-y-6">
        <header className="space-y-2">
          <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            Terms of Use
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Last updated: January 2027
          </p>
        </header>

        <section aria-label="Interactive Google Maps link fixer">
          <MapLinkFixer variant="compact" />
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            1. Independent utility &amp; no Google or Apple affiliation
          </h2>
          <p>
            {INDEPENDENT_TRADEMARK_DISCLAIMER} &ldquo;Google Maps&rdquo; is a
            trademark of Google LLC and &ldquo;Apple Maps&rdquo; is a trademark
            of Apple Inc., referenced strictly to describe URL compatibility.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            2. No guarantee of link resolution or place verification
          </h2>
          <p>
            {SITE_BRAND} is provided &ldquo;as is&rdquo; without warranties of
            any kind. Because short-link resolution depends on external
            third-party responses from Google infrastructure, MapFix cannot
            guarantee that every shortened link will resolve successfully or
            remain available over time. Furthermore, MapFix verifies URL
            structure only, does not check real-world business existence via the
            Google Places API, and cannot guarantee that an Apple Maps
            alternative link will display identical business details or search
            results to Google Maps.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            3. Acceptable use
          </h2>
          <p>
            You agree to use MapFix only for resolving or converting legitimate
            Google Maps and Apple Maps URLs for personal, informational, or
            everyday sharing purposes. You must not send automated high-volume
            traffic, attempt to bypass rate limits, probe internal
            infrastructure, or submit malicious payloads to the{" "}
            <code className="font-mono text-xs">/api/fix</code> endpoint.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            4. Service availability &amp; open-source license
          </h2>
          <p>
            MapFix may be modified, rate-limited, or discontinued at any time
            without notice. The source code is made available under the MIT
            License, allowing you to inspect, fork, or self-host your own
            instance.
          </p>
        </section>
      </article>
    </div>
  );
}
