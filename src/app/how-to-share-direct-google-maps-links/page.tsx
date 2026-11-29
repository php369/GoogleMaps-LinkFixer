import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MapLinkFixer } from "@/components/MapLinkFixer";

export const metadata: Metadata = {
  title: "How to Share Direct Google Maps Links",
  description:
    "Learn how to create and share clean, direct Google Maps URLs with Place IDs, coordinates, and directions that work reliably across every device.",
  alternates: {
    canonical: "/how-to-share-direct-google-maps-links",
  },
  openGraph: {
    title: "How to Share Direct Google Maps Links | MapFix",
    description:
      "Best practices for sharing durable, direct Google Maps URLs instead of brittle short links.",
    url: "/how-to-share-direct-google-maps-links",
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
        <span>Back to MapFix tool</span>
      </Link>

      <article className="mt-6 space-y-8">
        <header className="space-y-3">
          <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            How to Share Direct Google Maps Links
          </h1>
          <p className="text-base leading-relaxed text-[var(--text-secondary)]">
            Direct Google Maps URLs encode the place name, coordinates, Place
            ID, or route right inside the link. They do not depend on an extra
            shortener lookup, making them ideal for websites, calendar invites,
            delivery instructions, and travel notes.
          </p>
        </header>

        <section aria-label="Interactive Google Maps link fixer">
          <MapLinkFixer variant="compact" />
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            On desktop: Copy from the address bar
          </h2>
          <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[var(--text-secondary)]">
            <li>
              Search for the place or drop a pin in{" "}
              <code className="font-mono">google.com/maps</code>.
            </li>
            <li>
              Wait a moment for the URL in your browser&apos;s address bar to
              update with the place path or coordinates.
            </li>
            <li>
              Copy the address bar URL directly—or paste it into MapFix to strip
              excess sharing parameters while preserving the exact Place ID and
              coordinates.
            </li>
          </ol>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            On iPhone and Android: Convert the Share Sheet short link
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            The mobile Google Maps app defaults to generating{" "}
            <code className="font-mono">maps.app.goo.gl</code> links whenever
            you tap <strong className="text-[var(--text-primary)]">Share</strong>
            . To turn that mobile share link into a permanent direct URL:
          </p>
          <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[var(--text-secondary)]">
            <li>
              In Google Maps, select the place, route, or dropped pin and tap{" "}
              <strong className="text-[var(--text-primary)]">
                Share &rarr; Copy link
              </strong>
              .
            </li>
            <li>
              Paste the copied <code className="font-mono">maps.app.goo.gl</code>{" "}
              link into MapFix above and tap{" "}
              <strong className="text-[var(--text-primary)]">Fix Maps Link</strong>.
            </li>
            <li>
              Copy the resulting direct{" "}
              <code className="font-mono">www.google.com/maps</code> URL.
            </li>
          </ol>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            Preserving Place IDs vs. raw coordinates
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            A direct link with a Place ID or{" "}
            <code className="font-mono">/maps/place/...</code> path preserves
            business hours, photos, and reviews when opened, whereas a dropped
            pin preserves exact latitude and longitude. MapFix inspects the
            resolved destination and retains those exact identifiers instead of
            flattening routes or pins into generic text searches.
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
