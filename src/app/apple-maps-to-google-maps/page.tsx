import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { MapLinkFixer } from "@/components/MapLinkFixer";
import { INDEPENDENT_TRADEMARK_DISCLAIMER, SITE_BRAND } from "@/lib/site";

const TITLE = "Convert Apple Maps Links to Google Maps (Two-Way Converter)";
const DESCRIPTION =
  "Convert Apple Maps links (maps.apple.com) into direct Google Maps URLs, verified coordinates, and Plus Codes—or convert Google Maps links to Apple Maps. Free and open-source.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: "/apple-maps-to-google-maps",
  },
  openGraph: {
    type: "article",
    title: `${TITLE} | ${SITE_BRAND}`,
    description: DESCRIPTION,
    url: "/apple-maps-to-google-maps",
  },
  twitter: {
    card: "summary_large_image",
    title: `${TITLE} | ${SITE_BRAND}`,
    description: DESCRIPTION,
  },
};

const GUIDE_FAQS = [
  {
    question: "How do I open an Apple Maps link in Google Maps on Android or Windows?",
    answer:
      "Paste the maps.apple.com link into MapFix and select Fix or Convert. MapFix extracts the coordinates, place name, address, search query, or directions and generates a clean www.google.com/maps link you can open directly in Google Maps on Android, Windows, Linux, or any web browser.",
  },
  {
    question: "Why can't some maps.apple/p/... short links be converted automatically?",
    answer:
      "Newer iOS versions sometimes share opaque maps.apple/p/... short links that only reference an internal Apple Place ID without embedding coordinates or an address in the URL. Because Apple Place IDs are not compatible with Google Maps, MapFix refuses to guess a location. Open the place in Apple Maps, copy the full address or coordinates, or share a classic maps.apple.com URL containing ll= or address=.",
  },
  {
    question: "Does MapFix convert Google Maps links to Apple Maps too?",
    answer:
      "Yes. MapFix works in both directions: paste a Google Maps link (including maps.app.goo.gl short links) to get a direct Google Maps link plus an Apple Maps alternative, or paste an Apple Maps link to convert it into a direct Google Maps link.",
  },
];

export default function AppleMapsToGoogleMapsPage() {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: GUIDE_FAQS.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <JsonLd data={faqSchema} />

      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent)] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to {SITE_BRAND}</span>
      </Link>

      <article className="mt-6 space-y-8">
        <header className="space-y-3">
          <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            Convert Apple Maps Links to Google Maps
          </h1>
          <p className="text-base leading-relaxed text-[var(--text-secondary)]">
            Received an <code className="font-mono text-sm">maps.apple.com</code>{" "}
            location from an iPhone user while you are on Android, Windows, or
            Chrome? Paste it below to turn it into a clean{" "}
            <code className="font-mono text-sm">www.google.com/maps</code> URL
            (with tracking and sharing parameters stripped), exact coordinates,
            and an Open Location Code (Plus Code).
          </p>
        </header>

        <section aria-label="Interactive Apple Maps to Google Maps converter">
          <MapLinkFixer variant="compact" />
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            Supported Apple Maps link formats
          </h2>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--text-secondary)]">
            <li>
              <strong className="text-[var(--text-primary)]">
                Place pins &amp; coordinates:
              </strong>{" "}
              <code className="font-mono text-xs">
                maps.apple.com/place?coordinate=lat,lng&amp;name=...
              </code>{" "}
              and classic iOS share links with{" "}
              <code className="font-mono text-xs">ll=lat,lng</code> (plus{" "}
              <code className="font-mono text-xs">q=</code> or{" "}
              <code className="font-mono text-xs">address=</code>) convert to an
              exact Google Maps coordinate pin and a Plus Code.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                Addresses &amp; searches:
              </strong>{" "}
              <code className="font-mono text-xs">
                maps.apple.com/place?address=...
              </code>
              ,{" "}
              <code className="font-mono text-xs">
                maps.apple.com/search?query=...
              </code>
              , and classic{" "}
              <code className="font-mono text-xs">
                maps.apple.com/?sll=...&amp;q=...
              </code>{" "}
              convert cleanly into a Google Maps search URL without mistaking
              viewport <code className="font-mono text-xs">center=</code> or{" "}
              <code className="font-mono text-xs">sll=</code> parameters for
              exact pin coordinates.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                Directions &amp; travel mode:
              </strong>{" "}
              <code className="font-mono text-xs">
                maps.apple.com/directions?destination=...&amp;source=...&amp;mode=...
              </code>{" "}
              and classic{" "}
              <code className="font-mono text-xs">
                maps.apple.com/?daddr=...&amp;saddr=...&amp;dirflg=d|w|r|c
              </code>{" "}
              preserve destination, origin, and travel mode (driving, walking,
              transit, or bicycling) in Google Maps.
            </li>
          </ul>
        </section>

        <section className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            What about Apple Place ID and maps.apple/p/... short links?
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Apple Maps links that contain only an internal Apple identifier (
            <code className="font-mono text-xs">place-id=</code>,{" "}
            <code className="font-mono text-xs">auid=</code>, or an opaque{" "}
            <code className="font-mono text-xs">maps.apple/p/...</code> short
            link that does not redirect to coordinates or an address) cannot be
            translated reliably into Google Maps without guessing. MapFix
            reports these honestly instead of fabricating a misleading pin. If
            you run into one, copy the place&apos;s street address or dropped-pin
            coordinates from Apple Maps instead.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            Common questions
          </h2>
          <dl className="space-y-4 text-sm leading-relaxed">
            {GUIDE_FAQS.map((item) => (
              <div key={item.question} className="space-y-1">
                <dt className="font-semibold text-[var(--text-primary)]">
                  {item.question}
                </dt>
                <dd className="text-[var(--text-secondary)]">{item.answer}</dd>
              </div>
            ))}
          </dl>
        </section>

        <nav
          aria-label="Related guides"
          className="border-t border-[var(--border-subtle)] pt-6 text-sm"
        >
          <p className="font-semibold text-[var(--text-primary)]">
            Related guides
          </p>
          <ul className="mt-2 space-y-1.5">
            <li>
              <Link
                href="/how-to-fix-google-maps-links"
                className="text-[var(--accent)] hover:underline"
              >
                How to fix Google Maps short links (maps.app.goo.gl)
              </Link>
            </li>
            <li>
              <Link
                href="/how-to-share-direct-google-maps-links"
                className="text-[var(--accent)] hover:underline"
              >
                How to share direct Google Maps links
              </Link>
            </li>
            <li>
              <Link
                href="/bulk?from=apple-guide"
                className="text-[var(--accent)] hover:underline"
              >
                Convert spreadsheets of links with Bulk CSV &amp; API
              </Link>
            </li>
          </ul>
        </nav>

        <p className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-xs leading-relaxed text-[var(--text-muted)]">
          {INDEPENDENT_TRADEMARK_DISCLAIMER}
        </p>
      </article>
    </div>
  );
}
