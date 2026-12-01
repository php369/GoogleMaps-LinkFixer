import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MapLinkFixer } from "@/components/MapLinkFixer";
import { SITE_BRAND } from "@/lib/site";

const TITLE = "Why maps.app.goo.gl and Google Maps Links Are Not Opening";
const DESCRIPTION =
  "Technical breakdown of why maps.app.goo.gl links sometimes hang or fail to open on iPhone, Safari, Chrome, and messaging apps—plus direct and Apple Maps workarounds.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: "/why-google-maps-links-are-not-opening",
  },
  openGraph: {
    type: "article",
    title: `${TITLE} | ${SITE_BRAND}`,
    description: DESCRIPTION,
    url: "/why-google-maps-links-are-not-opening",
  },
  twitter: {
    card: "summary_large_image",
    title: `${TITLE} | ${SITE_BRAND}`,
    description: DESCRIPTION,
  },
};

export default function WhyNotOpeningPage() {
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
            Why Google Maps Links Are Not Opening
          </h1>
          <p className="text-base leading-relaxed text-[var(--text-secondary)]">
            Most Google Maps short links work without trouble in everyday use.
            However, users periodically run into{" "}
            <code className="font-mono text-sm">maps.app.goo.gl</code> links that
            keep loading indefinitely, show a blank tab, or fail to hand off to
            the map. Separating verified browser mechanics from common
            environmental causes helps pinpoint why it happens.
          </p>
        </header>

        <section aria-label="Interactive Google Maps link fixer">
          <MapLinkFixer variant="compact" />
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            App-based link handling vs. standard browser navigation
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            <strong>Verified technical behavior:</strong> A{" "}
            <code className="font-mono">maps.app.goo.gl</code> URL is a short
            redirect wrapper, not a self-contained map coordinate. Opening it in
            a browser requires reaching Google&apos;s servers to fetch an HTTP{" "}
            <code className="font-mono">301</code>/<code className="font-mono">302</code>{" "}
            redirect to <code className="font-mono">www.google.com/maps</code> or{" "}
            <code className="font-mono">maps.google.com</code>.
          </p>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            On mobile operating systems, that tap also interacts with{" "}
            <strong>iOS Universal Links</strong> (on Apple devices) and{" "}
            <strong>Android App Links</strong>. At a high level, the OS checks
            whether a native app has claimed the domain via an{" "}
            <code className="font-mono">apple-app-site-association</code> or{" "}
            <code className="font-mono">assetlinks.json</code> manifest, and
            either launches the Google Maps app directly or falls back to
            Safari/Chrome. Google does not publicly document every internal
            routing step behind <code className="font-mono">maps.app.goo.gl</code>,
            so short links may behave differently across regions, app versions,
            and older <code className="font-mono">goo.gl/maps</code> paths.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            Why links stall in Safari, Chrome, and in-app webviews
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            <strong>Observed user &amp; troubleshooting patterns:</strong>{" "}
            Stalls are most frequently reported when a short link is opened from
            an embedded webview (such as WhatsApp, Instagram, Telegram, Slack,
            or Gmail) rather than directly in Safari or Chrome. Embedded
            webviews apply their own navigation rules and often interrupt
            cross-domain redirects or native app handoffs.
          </p>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--text-secondary)]">
            <li>
              <strong className="text-[var(--text-primary)]">
                Safari on iPhone / macOS:
              </strong>{" "}
              If you previously tapped &ldquo;Open in Maps&rdquo; or dismissed a
              Universal Link banner, iOS remembers that domain preference.
              Sometimes a redirect chain stalls between Safari and the native
              app; pasting a direct <code className="font-mono">www.google.com/maps</code>{" "}
              URL, opening the generated Apple Maps alternative when available,
              or long-pressing the link to choose <em>Open in Browser</em>{" "}
              often resolves the hang.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                Chrome on desktop &amp; mobile:
              </strong>{" "}
              Strict privacy extensions, corporate proxies, or DNS filters
              sometimes block <code className="font-mono">goo.gl</code>{" "}
              shorteners as trackers while permitting{" "}
              <code className="font-mono">google.com/maps</code>. Testing in an
              incognito tab or converting the short link first quickly isolates
              extension interference.
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            Network, carrier, and legacy <code className="font-mono">goo.gl/maps</code> factors
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            DNS-level blockers (such as Pi-hole, NextDNS, or enterprise
            firewalls) and unstable mobile connections can cause the initial
            lookup to <code className="font-mono">maps.app.goo.gl</code> or
            older <code className="font-mono">goo.gl/maps</code> links to time
            out before the destination URL is even discovered. Expanding older
            archived links into canonical{" "}
            <code className="font-mono">www.google.com/maps</code> URLs keeps
            notes and itineraries usable without relying on the shortener.
          </p>
        </section>

        <section className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Known limitations of automated link resolution
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Server-side resolvers like MapFix depend on Google&apos;s public
            redirect endpoints responding normally. If Google returns an
            anti-bot challenge, consent interstitial, HTTP 429 rate limit, or
            timeout to a datacenter IP, automated resolution will fail. MapFix
            surfaces these failures transparently rather than guessing a
            location; when that happens, follow our{" "}
            <Link
              href="/how-to-fix-google-maps-links"
              className="font-medium text-[var(--accent)] hover:underline"
            >
              step-by-step fix and manual fallback guide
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
                href="/how-to-fix-google-maps-links"
                className="text-[var(--accent)] hover:underline"
              >
                How to fix Google Maps short links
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
          </ul>
        </nav>
      </article>
    </div>
  );
}
