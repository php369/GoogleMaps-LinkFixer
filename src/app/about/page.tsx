import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MapLinkFixer } from "@/components/MapLinkFixer";
import {
  GITHUB_REPO_URL,
  INDEPENDENT_TRADEMARK_DISCLAIMER,
  SITE_BRAND,
  SITE_PRIMARY_DESCRIPTION,
} from "@/lib/site";

const TITLE = "About MapFix – Google Maps Link Fixer";
const DESCRIPTION =
  "Learn about MapFix – Google Maps Link Fixer, an independent free open-source utility that resolves Google Maps short links into direct URLs and converts links both ways between Google Maps and Apple Maps.";

export const metadata: Metadata = {
  title: {
    absolute: TITLE,
  },
  description: DESCRIPTION,
  alternates: {
    canonical: "/about",
  },
  openGraph: {
    type: "website",
    title: TITLE,
    description: DESCRIPTION,
    url: "/about",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

export default function AboutPage() {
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
        <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl">
          About {SITE_BRAND}
        </h1>

        <p className="text-base leading-relaxed text-[var(--text-secondary)]">
          {SITE_PRIMARY_DESCRIPTION} When a{" "}
          <code className="font-mono text-sm">maps.app.goo.gl</code> or{" "}
          <code className="font-mono text-sm">goo.gl/maps</code> short link
          stalls in an embedded browser—or when someone shares an{" "}
          <code className="font-mono text-sm">maps.apple.com</code> link with an
          Android or Windows user—MapFix resolves and converts it cleanly into
          direct Google Maps and Apple Maps links alongside exact coordinates
          and a Plus Code when available.
        </p>

        <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
          Note: Several unrelated tools and services exist under the name
          &ldquo;MapFix.&rdquo; This open-source project specifically refers to{" "}
          <strong className="text-[var(--text-primary)]">{SITE_BRAND}</strong>,
          hosted at <code className="font-mono text-xs">usemapfix.com</code>{" "}
          (formerly{" "}
          <code className="font-mono text-xs">
            google-maps-link-fixer.vercel.app
          </code>
          ). MapFix does not check real-world business existence via the Google
          Places API and never converts Google-only Place IDs or ambiguous map
          centers into misleading Apple Maps pins.
        </p>

        <section aria-label="Interactive Google Maps link fixer">
          <MapLinkFixer variant="compact" />
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            Design principles
          </h2>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--text-secondary)]">
            <li>
              <strong className="text-[var(--text-primary)]">
                Zero accounts or link storage:
              </strong>{" "}
              No login, no database of submitted links, and no advertising
              trackers, cross-site tracking, or marketing cookies (aggregate
              page views are measured with cookieless Vercel Web Analytics).
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                Strict security boundaries:
              </strong>{" "}
              Every input and redirect hop is validated against isolated Google
              Maps and Apple Maps hostname allowlists with DNS-pinned SSRF
              protections.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                Clean, parameter-stripped links:
              </strong>{" "}
              Known sharing and ad-tracking parameters (
              <code className="font-mono text-xs">g_ep</code>,{" "}
              <code className="font-mono text-xs">entry</code>,{" "}
              <code className="font-mono text-xs">shh</code>,{" "}
              <code className="font-mono text-xs">utm_*</code>,{" "}
              <code className="font-mono text-xs">fbclid</code>,{" "}
              <code className="font-mono text-xs">gclid</code>) are stripped
              while Place IDs, coordinates, and directions stay intact.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                Honest failure handling:
              </strong>{" "}
              If Google denies an automated request or a destination cannot be
              verified, MapFix never fabricates a result.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                Open source:
              </strong>{" "}
              The full codebase is publicly available under the MIT License on{" "}
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[var(--accent)] hover:underline"
              >
                GitHub
              </a>
              .
            </li>
          </ul>
        </section>

        <nav
          aria-label="Helpful links"
          className="flex flex-wrap gap-x-5 gap-y-2 border-t border-[var(--border-subtle)] pt-4 text-sm"
        >
          <Link
            href="/apple-maps-to-google-maps"
            className="text-[var(--accent)] hover:underline"
          >
            Apple Maps to Google Maps Guide
          </Link>
          <Link
            href="/how-to-fix-google-maps-links"
            className="text-[var(--accent)] hover:underline"
          >
            How to Fix Google Maps Links
          </Link>
          <Link
            href="/privacy"
            className="text-[var(--accent)] hover:underline"
          >
            Privacy Policy
          </Link>
          <Link href="/terms" className="text-[var(--accent)] hover:underline">
            Terms of Use
          </Link>
        </nav>

        <p className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-xs leading-relaxed text-[var(--text-muted)]">
          {INDEPENDENT_TRADEMARK_DISCLAIMER}
        </p>
      </article>
    </div>
  );
}
