import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MapLinkFixer } from "@/components/MapLinkFixer";
import { SITE_BRAND } from "@/lib/site";

const TITLE = "How to Fix Google Maps Short Links When They Won't Open";
const DESCRIPTION =
  "Google Maps short link not working? Learn why maps.app.goo.gl redirects fail, how to expand them into direct URLs, and how to get Apple Maps alternatives.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: "/how-to-fix-google-maps-links",
  },
  openGraph: {
    type: "article",
    title: `${TITLE} | ${SITE_BRAND}`,
    description: DESCRIPTION,
    url: "/how-to-fix-google-maps-links",
  },
  twitter: {
    card: "summary_large_image",
    title: `${TITLE} | ${SITE_BRAND}`,
    description: DESCRIPTION,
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
        <span>Back to MapFix – Google Maps Link Fixer</span>
      </Link>

      <article className="mt-6 space-y-8">
        <header className="space-y-3">
          <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            How to Fix Google Maps Short Links
          </h1>
          <p className="text-base leading-relaxed text-[var(--text-secondary)]">
            When a Google Maps short link stops working—staying stuck on a
            loading screen or failing inside a chat app—expanding it into a
            direct <code className="font-mono text-sm">www.google.com/maps</code>{" "}
            URL usually gets the location opening reliably again.
          </p>
        </header>

        <section aria-label="Interactive Google Maps link fixer">
          <MapLinkFixer variant="compact" />
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            What Google Maps short links are and how redirection works
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            When you tap Share inside the Google Maps mobile app, it creates a
            short redirect URL under{" "}
            <code className="font-mono">maps.app.goo.gl</code> (or, for older
            links, <code className="font-mono">goo.gl/maps</code>). That short
            address does not contain coordinates or a place name directly. When
            clicked, the browser or operating system sends an HTTPS request to
            Google&apos;s redirect service, which responds with an HTTP{" "}
            <code className="font-mono">301</code> or{" "}
            <code className="font-mono">302</code> redirect pointing to the full
            Google Maps destination URL.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            Why a short link might fail
          </h2>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--text-secondary)]">
            <li>
              <strong className="text-[var(--text-primary)]">
                Truncated token:
              </strong>{" "}
              Missing even one character at the end of a{" "}
              <code className="font-mono">maps.app.goo.gl</code> code during
              copy/paste causes Google to return HTTP 404 Not Found.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                In-app webview stalls:
              </strong>{" "}
              Embedded browsers inside messaging or social apps sometimes fail to
              follow universal-link handoffs properly.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                Network or proxy filtering:
              </strong>{" "}
              Corporate firewalls, DNS ad-blockers, or VPN rules occasionally
              block shortener domains while still allowing{" "}
              <code className="font-mono">www.google.com/maps</code>.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                Automated rate limits:
              </strong>{" "}
              Google servers may present a consent interstitial or anti-bot
              verification page when too many requests originate from a shared IP.
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            How MapFix resolves the destination
          </h2>
          <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[var(--text-secondary)]">
            <li>
              <strong className="text-[var(--text-primary)]">
                Strict domain validation:
              </strong>{" "}
              MapFix checks that your link is HTTPS and belongs to an allowlisted
              Google Maps host (<code className="font-mono">maps.app.goo.gl</code>,{" "}
              <code className="font-mono">goo.gl/maps</code>,{" "}
              <code className="font-mono">google.com/maps</code>,{" "}
              <code className="font-mono">www.google.com/maps</code>, or{" "}
              <code className="font-mono">maps.google.com</code>).
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                Server-side redirect expansion:
              </strong>{" "}
              For short links, the Node.js endpoint follows redirects manually
              (up to 8 hops), verifying every hop stays on official Google Maps
              domains.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                Destination preservation, Apple Maps &amp; Plus Codes:
              </strong>{" "}
              MapFix keeps Place IDs, coordinates, and route parameters intact
              while stripping tracking and sharing parameters such as{" "}
              <code className="font-mono">g_ep</code>,{" "}
              <code className="font-mono">entry</code>,{" "}
              <code className="font-mono">shh</code>,{" "}
              <code className="font-mono">utm_*</code>,{" "}
              <code className="font-mono">fbclid</code>, and{" "}
              <code className="font-mono">gclid</code>. When usable coordinates,
              names, addresses, search queries, or routes are extracted, MapFix
              also provides an Apple Maps alternative and a coordinate-based
              Plus Code—while leaving Google Place ID-only or map-center-only
              links un-converted rather than inventing a pin.
            </li>
          </ol>
        </section>

        <section className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            What happens when Google refuses automated resolution—and manual fallback
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            If Google responds with an HTTP 429/403 refusal, CAPTCHA, or
            consent wall, MapFix never fabricates a destination or returns the
            broken short link as fixed. Instead, you can manually obtain a full
            URL: open the link or place directly in the Google Maps desktop web
            app, wait for the address bar to update to{" "}
            <code className="font-mono">https://www.google.com/maps/...</code>,
            and copy that full URL—or see our{" "}
            <Link
              href="/how-to-share-direct-google-maps-links"
              className="font-medium text-[var(--accent)] hover:underline"
            >
              guide to sharing direct Google Maps links
            </Link>
            .
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            Browser and mobile troubleshooting
          </h2>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--text-secondary)]">
            <li>
              <strong className="text-[var(--text-primary)]">
                Escape in-app browsers:
              </strong>{" "}
              If a link stalls inside WhatsApp, Instagram, or Slack, tap the menu
              and choose <em>Open in Safari</em> or <em>Open in Chrome</em>.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                iPhone &amp; Safari:
              </strong>{" "}
              Paste the expanded link from MapFix into Safari if an app handoff
              hangs, or long-press the link to choose whether to open in the
              Google Maps app or browser tab.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                Desktop Chrome &amp; Firefox:
              </strong>{" "}
              Temporarily test in an incognito/private window if an ad blocker or
              URL-tracking-stripping extension blocks{" "}
              <code className="font-mono">goo.gl</code> redirects.
            </li>
          </ul>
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
                Why maps.app.goo.gl and Google Maps links are not opening
              </Link>
            </li>
            <li>
              <Link
                href="/how-to-share-direct-google-maps-links"
                className="text-[var(--accent)] hover:underline"
              >
                How to convert and share direct Google Maps links
              </Link>
            </li>
          </ul>
        </nav>
      </article>
    </div>
  );
}
