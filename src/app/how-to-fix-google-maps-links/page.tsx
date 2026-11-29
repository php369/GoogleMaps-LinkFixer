import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MapLinkFixer } from "@/components/MapLinkFixer";

export const metadata: Metadata = {
  title: "How to Fix Google Maps Short Links",
  description:
    "Step-by-step guide to fixing Google Maps short links (maps.app.goo.gl and goo.gl/maps) that fail to open or stall when shared across phones and desktop browsers.",
  alternates: {
    canonical: "/how-to-fix-google-maps-links",
  },
  openGraph: {
    title: "How to Fix Google Maps Short Links | MapFix",
    description:
      "Convert problematic maps.app.goo.gl links into direct, reliable Google Maps URLs in seconds.",
    url: "/how-to-fix-google-maps-links",
  },
};

export default function HowToFixPage() {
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
            How to Fix Google Maps Short Links
          </h1>
          <p className="text-base leading-relaxed text-[var(--text-secondary)]">
            If a <code className="font-mono text-sm">maps.app.goo.gl</code> or{" "}
            <code className="font-mono text-sm">goo.gl/maps</code> link stays
            stuck on a loading screen or refuses to open on a recipient&apos;s
            device, expanding it into a direct{" "}
            <code className="font-mono text-sm">www.google.com/maps</code> URL
            often solves the problem immediately.
          </p>
        </header>

        <section aria-label="Interactive Google Maps link fixer">
          <MapLinkFixer variant="compact" />
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            Step 1: Copy the complete shortened link
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Copy the full URL starting with{" "}
            <code className="font-mono">https://</code>. Watch out for trailing
            punctuation or line breaks when copying from group chats, PDFs, or
            email threads—missing even a single character from a{" "}
            <code className="font-mono">maps.app.goo.gl</code> token will cause
            Google&apos;s redirect server to return a 404 Not Found response.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            Step 2: Expand and verify the destination
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Paste the URL into MapFix above and select{" "}
            <strong className="text-[var(--text-primary)]">Fix Maps Link</strong>
            . MapFix queries the redirect target from a Node.js server, verifies
            every redirect stays on official Google Maps hostnames, identifies
            whether the link represents a Place, Directions, Search, or Dropped
            Pin, and strips unnecessary share-sheet parameters such as{" "}
            <code className="font-mono">g_ep</code> or{" "}
            <code className="font-mono">entry</code>.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            Step 3: Copy or open the direct Maps URL
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Once resolved, click{" "}
            <strong className="text-[var(--text-primary)]">Copy Fixed Link</strong>{" "}
            to share the clean URL with someone else, or{" "}
            <strong className="text-[var(--text-primary)]">
              Open in Google Maps
            </strong>{" "}
            to launch the destination directly on your current device.
          </p>
        </section>

        <section className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            What if automated resolution is blocked?
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Occasionally, Google presents a rate limit, consent screen, or
            anti-bot challenge to server-side requests. MapFix will never guess a
            destination when that happens. Instead, open the place directly in
            Google Maps, copy the full address from your desktop browser bar or
            use{" "}
            <strong className="text-[var(--text-primary)]">
              Share &rarr; Copy link
            </strong>{" "}
            on mobile, and check our{" "}
            <Link
              href="/how-to-share-direct-google-maps-links"
              className="font-medium text-[var(--accent)] hover:underline"
            >
              direct link sharing guide
            </Link>
            .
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
                href="/why-google-maps-links-are-not-opening"
                className="text-[var(--accent)] hover:underline"
              >
                Why Google Maps links are not opening (common causes)
              </Link>
            </li>
            <li>
              <Link
                href="/how-to-share-direct-google-maps-links"
                className="text-[var(--accent)] hover:underline"
              >
                How to share direct Google Maps links without shorteners
              </Link>
            </li>
          </ul>
        </nav>
      </article>
    </div>
  );
}
