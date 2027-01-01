import Link from "next/link";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { MapLinkFixer } from "@/components/MapLinkFixer";
import {
  absoluteUrl,
  getSiteUrl,
  INDEPENDENT_TRADEMARK_DISCLAIMER,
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
      "Paste your maps.app.goo.gl or goo.gl/maps URL into MapFix – Google Maps Link Fixer and select Fix or Convert. MapFix resolves the redirect on the server, checks the destination structure, strips tracking and sharing parameters (such as g_ep, entry, shh, utm_*, fbclid, and gclid), and gives you a direct google.com/maps link to copy—plus an Apple Maps alternative when supported.",
  },
  {
    question: "Can MapFix convert links both ways between Google Maps and Apple Maps?",
    answer:
      "Yes. Paste a Google Maps link (maps.app.goo.gl, goo.gl/maps, or google.com/maps) to get a fixed direct Google Maps URL plus an Apple Maps alternative, or paste an Apple Maps link (maps.apple.com) to convert it into a direct Google Maps URL—along with verified coordinates and a Plus Code when available. Provider-specific ID-only links (such as Google Place ID-only URLs or Apple Place ID / maps.apple/p/... short links without coordinates or an address) cannot be converted directly, and listings or search results may differ between Google Maps and Apple Maps.",
  },
  {
    question: "Why does a coordinate link look different in Google Maps and Apple Maps?",
    answer:
      "A coordinate-only URL (such as maps.google.com/?ll=lat,lng or ?q=lat,lng) points to raw latitude and longitude rather than a verified business listing. Google Maps may center visually on that intersection without a named label, whereas Apple Maps places a pin at those exact coordinates. Any Plus Code shown encodes the supplied coordinates, not a verified business or building.",
  },
  {
    question: "Does MapFix work when a Google Maps link won't open in Safari on iPhone or in Chrome?",
    answer:
      "Yes. MapFix runs in Safari, Chrome, and any modern mobile or desktop browser on iOS, Android, macOS, Windows, and Linux. Converting a stalled short link into a direct www.google.com/maps URL—or opening the generated Apple Maps alternative on Apple devices—often bypasses redirect handoff issues.",
  },
  {
    question: "Is MapFix free and do I need an extension or Google API key?",
    answer:
      "Yes, MapFix – Google Maps Link Fixer is free and open-source (MIT License). It works directly in your browser without any extension, user account, or Google Maps API key.",
  },
  {
    question: "Does MapFix remove tracking and sharing parameters from Google Maps links?",
    answer:
      "Yes. MapFix strips known share-sheet and ad-tracking query parameters—including g_ep, g_st, entry, lucs, skid, coh, shh, shs, shorturl, ts, utm_*, fbclid, gclid, dclid, and msclkid—while preserving Place IDs (query_place_id, place_id, ftid, cid), coordinates, and route parameters so the link stays clean and functional. It does not remove data tokens needed to identify a place, and Google or Apple still receive standard requests when you open the link in your browser.",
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
  {
    host: "maps.apple.com/...",
    note: "Apple Maps Place, Search, Directions, and classic coordinate links (converts to Google Maps)",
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
              Fix broken Google Maps short links, strip tracking and sharing
              parameters, convert both ways between Google Maps and Apple Maps,
              and copy coordinates or Plus Codes. No installation. No account.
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
                Why short Maps links stall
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
                coordinates, and directions, and strips tracking and sharing
                parameters such as{" "}
                <code className="font-mono text-xs">g_ep</code>,{" "}
                <code className="font-mono text-xs">entry</code>,{" "}
                <code className="font-mono text-xs">shh</code>,{" "}
                <code className="font-mono text-xs">utm_*</code>,{" "}
                <code className="font-mono text-xs">fbclid</code>, and{" "}
                <code className="font-mono text-xs">gclid</code>. When usable
                destination data is extracted, MapFix also generates an Apple
                Maps alternative, exact coordinates, and an Open Location Code
                (Plus Code) representing those coordinates.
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
                  Two-way Google Maps &harr; Apple Maps conversion
                </h3>
                <ul className="space-y-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  <li>
                    <strong className="text-[var(--text-primary)]">
                      Coordinates &amp; dropped pins:
                    </strong>{" "}
                    Converts verified coordinates cleanly in both directions (exact
                    coordinate pin in Apple Maps or Google Maps) alongside an Open
                    Location Code (Plus Code).
                  </li>
                  <li>
                    <strong className="text-[var(--text-primary)]">
                      Place name, address, search &amp; directions:
                    </strong>{" "}
                    Preserves names, addresses, search queries, and complete routes
                    (including driving, walking, transit, and cycling modes) across
                    both providers.
                  </li>
                  <li>
                    <strong className="text-[var(--text-primary)]">
                      Honest boundaries:
                    </strong>{" "}
                    Provider-only IDs (Google Place ID-only links, Apple{" "}
                    <code className="font-mono">place-id</code> /{" "}
                    <code className="font-mono">auid</code> links, or opaque{" "}
                    <code className="font-mono">maps.apple/p/...</code> links
                    without coordinates) and viewport-only centers (
                    <code className="font-mono">/@lat,lng</code>,{" "}
                    <code className="font-mono">center=</code>,{" "}
                    <code className="font-mono">sll=</code>) are never turned into
                    fabricated pins. Listings may differ between Google Maps and
                    Apple Maps.
                  </li>
                </ul>
              </div>

              <div className="space-y-2 pt-1">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  Supported Google Maps &amp; Apple Maps URLs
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
                  href="/apple-maps-to-google-maps"
                  className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
                >
                  <span>Convert Apple Maps to Google Maps</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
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
                <Link
                  href="/bulk?from=home"
                  className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
                >
                  <span>Bulk CSV &amp; JSON API</span>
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
                  cookieless Vercel Web Analytics. {INDEPENDENT_TRADEMARK_DISCLAIMER}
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
