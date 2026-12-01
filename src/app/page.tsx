import Link from "next/link";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { MapLinkFixer } from "@/components/MapLinkFixer";
import {
  absoluteUrl,
  getSiteUrl,
  GOOGLE_DISCLAIMER,
  SITE_BRAND,
  SITE_PRIMARY_DESCRIPTION,
} from "@/lib/site";

const FAQS = [
  {
    question: "Why is my Google Maps link not opening?",
    answer:
      "Most Google Maps links open normally, but shortened maps.app.goo.gl or legacy goo.gl/maps links can stall inside in-app browsers, messaging apps, corporate proxies, or mobile app handoffs when an intermediate redirect fails to complete.",
  },
  {
    question: "Why does maps.app.goo.gl keep loading?",
    answer:
      "A maps.app.goo.gl URL has to complete one or more HTTP redirects and app-link checks before loading the map destination. If Safari, Chrome, or an embedded webview blocks or stalls that redirect, the page stays stuck loading.",
  },
  {
    question: "How do I convert a Google Maps short link into a full URL?",
    answer:
      "Paste your maps.app.goo.gl or goo.gl/maps URL into MapFix – Google Maps Link Fixer and select Fix Maps Link. MapFix resolves the redirect on the server, checks the destination structure, removes sharing clutter, and gives you a direct google.com/maps link to copy.",
  },
  {
    question: "Does MapFix work when a Google Maps link won't open in Safari on iPhone or in Chrome?",
    answer:
      "Yes. MapFix runs in Safari, Chrome, and any modern mobile or desktop browser on iOS, Android, macOS, Windows, and Linux. Converting a stalled short link into a direct www.google.com/maps URL often bypasses redirect handoff issues.",
  },
  {
    question: "Is MapFix free and do I need an extension or Google API key?",
    answer:
      "Yes, MapFix – Google Maps Link Fixer is free and open-source (MIT License). It works directly in your browser without any extension, user account, or Google Maps API key.",
  },
  {
    question: "Does MapFix store my submitted links or use tracking cookies?",
    answer:
      "No. MapFix has no database and does not store submitted links or browsing history, and it uses no advertising trackers, cross-site tracking, or marketing cookies. Aggregate page views are measured using cookieless Vercel Web Analytics, while Vercel and Google servers briefly process technical request metadata during routing and link resolution.",
  },
  {
    question: "What happens if Google refuses to resolve a link?",
    answer:
      "If Google returns an access denial, CAPTCHA, consent wall, or timeout, MapFix reports the rejection honestly without inventing a destination. You can still open Google Maps directly and use Share → Copy link.",
  },
];

const SUPPORTED_URLS = [
  {
    host: "maps.app.goo.gl/...",
    note: "Current Google Maps mobile and desktop Share links",
  },
  {
    host: "goo.gl/maps/...",
    note: "Legacy Google Maps short URLs (/maps/ paths only)",
  },
  {
    host: "www.google.com/maps/...",
    note: "Full Place, Directions, Search, Pin, and Shortlist URLs",
  },
  {
    host: "maps.google.com/...",
    note: "Classic Maps subdomain links with query or Place parameters",
  },
];

export default function HomePage() {
  const siteUrl = getSiteUrl();

  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_BRAND,
    alternateName: "MapFix Google Maps Link Fixer",
    url: siteUrl,
    description: SITE_PRIMARY_DESCRIPTION,
  };

  const webAppSchema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: SITE_BRAND,
    url: siteUrl,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "macOS, Windows, Linux, iOS, Android",
    browserRequirements: "Requires a modern web browser with JavaScript enabled",
    isAccessibleForFree: true,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    description: SITE_PRIMARY_DESCRIPTION,
    license: "https://opensource.org/licenses/MIT",
  };

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return (
    <>
      <JsonLd data={websiteSchema} />
      <JsonLd data={webAppSchema} />
      <JsonLd data={faqSchema} />

      {/* Focused Utility Workbench */}
      <section className="topo-grid-bg border-b border-[var(--border-subtle)] py-10 sm:py-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <div className="mb-6 space-y-2.5">
            <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl sm:leading-[1.12]">
              Your Google Maps link should just work.
            </h1>
            <p className="text-base leading-relaxed text-[var(--text-secondary)]">
              Fix and convert Google Maps short links into direct, shareable
              location links. No installation. No account. Just paste and fix.
            </p>
          </div>

          <MapLinkFixer variant="hero" />
        </div>
      </section>

      {/* Editorial Reference, Supported URLs & Verification Model */}
      <section
        id="how-it-works"
        className="border-b border-[var(--border-subtle)] py-12 sm:py-16"
      >
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="space-y-4 md:col-span-7">
              <h2 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
                Why short Maps links stall—and what MapFix does
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                Short links from{" "}
                <code className="font-mono text-xs">maps.app.goo.gl</code> or
                legacy <code className="font-mono text-xs">goo.gl/maps</code>{" "}
                rely on intermediate HTTP redirects and mobile app-handoff
                checks. Inside messaging webviews, strict browser privacy
                filters, or cross-device shares, that redirect chain can stall
                on a loading screen.
              </p>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                MapFix works as a server-side Google Maps short URL expander and
                converter: it resolves redirects over HTTPS, verifies every hop
                stays on official Google Maps domains, preserves Place IDs,
                coordinates, and directions, and strips sharing clutter such as{" "}
                <code className="font-mono text-xs">g_ep</code>,{" "}
                <code className="font-mono text-xs">entry</code>, and{" "}
                <code className="font-mono text-xs">shh</code>. When reliable
                destination data is extracted, MapFix also offers an Apple
                Maps link, verified coordinates, and a global Open Location Code
                (Plus Code).
              </p>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 font-mono text-xs">
                <div className="text-[var(--text-muted)]">
                  Before: https://maps.app.goo.gl/HN1qBQ8...
                </div>
                <div className="mt-1.5 break-all text-[var(--accent)]">
                  After: https://www.google.com/maps?q=...&amp;ftid=0x...
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  Supported Google Maps URLs
                </h3>
                <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                  {SUPPORTED_URLS.map((item) => (
                    <li key={item.host} className="flex flex-wrap items-baseline gap-x-2">
                      <code className="font-mono font-medium text-[var(--text-primary)]">
                        {item.host}
                      </code>
                      <span className="text-[var(--text-muted)]">— {item.note}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap gap-x-5 gap-y-2 pt-2 text-sm">
                <Link
                  href="/how-to-fix-google-maps-links"
                  className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
                >
                  <span>How to fix Google Maps short links</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href="/why-google-maps-links-are-not-opening"
                  className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
                >
                  <span>Why Google Maps links fail to open</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href="/how-to-share-direct-google-maps-links"
                  className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
                >
                  <span>How to share direct Google Maps links</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="space-y-6 border-t border-[var(--border-subtle)] pt-6 md:col-span-5 md:border-t-0 md:border-l md:pt-0 md:pl-8">
              <div className="space-y-3">
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  How status badges work
                </h2>
                <dl className="space-y-3 text-xs leading-relaxed">
                  <div>
                    <dt className="font-semibold text-emerald-700 dark:text-emerald-400">
                      Resolved / Verified Structure
                    </dt>
                    <dd className="text-[var(--text-secondary)]">
                      Redirect completed and a Place ID, Feature ID, coordinate
                      pair, or route was extracted from the URL.
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-amber-700 dark:text-amber-400">
                      Accepted · Unverified
                    </dt>
                    <dd className="text-[var(--text-secondary)]">
                      Valid Google Maps link (such as a text search or bare map
                      viewport) preserved without claiming place existence.
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-sky-700 dark:text-sky-400">
                      Incomplete
                    </dt>
                    <dd className="text-[var(--text-secondary)]">
                      Valid Google Maps interface URL (e.g.{" "}
                      <code className="font-mono">/maps/dir/?api=1</code>) missing
                      specific origin or destination parameters.
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-red-700 dark:text-red-400">
                      Rejected
                    </dt>
                    <dd className="text-[var(--text-secondary)]">
                      Non-Maps domain, out-of-range coordinates, redirect security
                      block, or Google anti-bot refusal.
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-4 text-xs leading-relaxed text-[var(--text-muted)]">
                <h3 className="font-semibold text-[var(--text-primary)]">
                  Privacy &amp; independence
                </h3>
                <p>
                  MapFix does not store submitted links, require sign-in, or use
                  ad trackers or cross-site cookies; aggregate page views use
                  cookieless Vercel Web Analytics. {GOOGLE_DISCLAIMER}
                </p>
                <p>
                  <Link
                    href="/about"
                    className="font-medium text-[var(--accent)] hover:underline"
                  >
                    About MapFix
                  </Link>{" "}
                  ·{" "}
                  <Link
                    href="/privacy"
                    className="font-medium text-[var(--accent)] hover:underline"
                  >
                    Privacy Policy
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Accordion FAQ */}
      <section
        id="faq"
        className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] py-12 sm:py-16"
      >
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <h2 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            Frequently Asked Questions
          </h2>

          <div className="mt-6 divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
            {FAQS.map((faq) => (
              <details key={faq.question} className="group py-2">
                <summary className="flex min-h-11 cursor-pointer list-none select-none items-center justify-between gap-4 rounded-md py-2 text-sm font-semibold text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] [&::-webkit-details-marker]:hidden">
                  <span>{faq.question}</span>
                  <ChevronDown
                    className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-200 group-open:rotate-180"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </summary>
                <p className="pb-2.5 pr-4 text-sm leading-relaxed text-[var(--text-secondary)] sm:pr-8">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>

          <p className="mt-5 text-xs text-[var(--text-muted)]">
            Canonical tool URL:{" "}
            <span className="font-mono">{absoluteUrl("/")}</span>
          </p>
        </div>
      </section>
    </>
  );
}
