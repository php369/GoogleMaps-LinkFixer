import Link from "next/link";
import {
  ArrowUpRight,
  Compass,
  Link2,
  Lock,
  MapPinned,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { MapLinkFixer } from "@/components/MapLinkFixer";
import { absoluteUrl, getSiteUrl, SITE_NAME } from "@/lib/site";

const FAQS = [
  {
    question: "Why is my Google Maps link not opening?",
    answer:
      "Most Google Maps links open normally, but shortened maps.app.goo.gl or legacy goo.gl/maps links can occasionally stall inside in-app browsers, messaging apps, corporate proxies, or cross-platform mobile handoffs when the redirect chain fails to complete.",
  },
  {
    question: "Why does maps.app.goo.gl keep loading?",
    answer:
      "A maps.app.goo.gl URL must perform one or more HTTP redirects and app-link checks before loading the map destination. If a browser blocks the intermediate redirect, experiences a DNS or network timeout, or gets stuck trying to hand off to a mobile app, the page can appear stuck loading.",
  },
  {
    question: "How do I convert a Google Maps short link into a full URL?",
    answer:
      "Paste the shortened maps.app.goo.gl or goo.gl/maps link into MapFix and select Fix Maps Link. MapFix resolves the redirect server-side, validates the destination structure, strips tracking clutter, and gives you a clean direct google.com/maps URL ready to copy.",
  },
  {
    question: "Does MapFix work on iPhone?",
    answer:
      "Yes. MapFix runs in Safari, Chrome, and any modern mobile browser on iOS without requiring an app download or browser extension. The generated direct URL can open in Apple-hosted browsers or hand off to the Google Maps iOS app.",
  },
  {
    question: "Does MapFix work on Android?",
    answer:
      "Yes. MapFix works in Chrome, Firefox, and other browsers on Android. Once converted, you can copy the direct link or tap Open in Google Maps.",
  },
  {
    question: "Is MapFix free?",
    answer:
      "Yes. MapFix is free, open-source software released under the MIT License, with no user accounts, subscriptions, or paid API requirements.",
  },
  {
    question: "Do I need to install an extension?",
    answer:
      "No. MapFix works entirely in your browser on macOS, Windows, Linux, iOS, and Android with zero extensions or native software required.",
  },
  {
    question: "Does MapFix store my submitted links?",
    answer:
      "No. MapFix does not use a database and does not persist submitted links or browsing history. Links are processed transiently in memory to resolve and validate the destination. Standard hosting infrastructure may temporarily process technical request metadata such as IP addresses for routing and rate limiting.",
  },
  {
    question: "Does MapFix require Google Maps API access?",
    answer:
      "No. MapFix inspects standard HTTP redirects and Google Maps URL structures without any Google Maps API key. Because it does not query the Google Places API, it verifies URL destination structure rather than guaranteeing real-world business existence.",
  },
  {
    question: "What happens if Google refuses to resolve a link?",
    answer:
      "If Google responds with an access denial, CAPTCHA, consent interstitial, or timeout, MapFix reports the failure honestly without fabricating a result and provides instructions for manually copying the full location URL from Google Maps.",
  },
];

const SUPPORTED_FORMATS = [
  {
    domain: "maps.app.goo.gl",
    example: "https://maps.app.goo.gl/...",
    purpose: "Modern Google Maps short links created from mobile and desktop Share sheets.",
  },
  {
    domain: "goo.gl/maps",
    example: "https://goo.gl/maps/...",
    purpose: "Legacy Google Maps short links (only /maps/ paths are accepted).",
  },
  {
    domain: "www.google.com/maps & google.com/maps",
    example: "https://www.google.com/maps/place/...",
    purpose: "Full Google Maps URLs for places, directions, searches, and dropped pins.",
  },
  {
    domain: "maps.google.com",
    example: "https://maps.google.com/?q=...",
    purpose: "Classic Maps subdomain URLs with coordinate, search, or Place ID parameters.",
  },
];

export default function HomePage() {
  const siteUrl = getSiteUrl();

  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: siteUrl,
    description:
      "Open-source Google Maps link fixer and URL converter for maps.app.goo.gl and goo.gl/maps links.",
  };

  const webAppSchema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "MapFix Google Maps Link Fixer",
    url: siteUrl,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any",
    isAccessibleForFree: true,
    description:
      "Server-side Google Maps short link resolver and URL converter that outputs clean, direct, shareable Google Maps URLs.",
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

      {/* Hero Section */}
      <section className="topo-grid-bg border-b border-[var(--border-subtle)] py-12 sm:py-18">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="mb-8 max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
              <Compass
                className="h-3.5 w-3.5 text-[var(--accent)]"
                aria-hidden="true"
              />
              <span>Open-Source Google Maps URL Resolver &amp; Converter</span>
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-5xl sm:leading-[1.1]">
              Your Google Maps link should just work.
            </h1>

            <p className="text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
              Fix and convert Google Maps short links into direct, shareable
              location links. No installation. No account. Just paste and fix.
            </p>
          </div>

          <MapLinkFixer variant="hero" />

          <div className="mt-6 grid grid-cols-1 gap-3 text-xs text-[var(--text-secondary)] sm:grid-cols-3">
            <div className="flex items-center gap-2">
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-[var(--accent)]"
                aria-hidden="true"
              />
              <span>Strict domain allowlist &amp; SSRF-safe resolution</span>
            </div>
            <div className="flex items-center gap-2">
              <Lock
                className="h-4 w-4 shrink-0 text-[var(--accent)]"
                aria-hidden="true"
              />
              <span>No database, no accounts, no tracking cookies</span>
            </div>
            <div className="flex items-center gap-2">
              <Smartphone
                className="h-4 w-4 shrink-0 text-[var(--accent)]"
                aria-hidden="true"
              />
              <span>Works across iOS, Android, macOS, Windows &amp; Linux</span>
            </div>
          </div>
        </div>
      </section>

      {/* Why Short Links Fail */}
      <section className="border-b border-[var(--border-subtle)] py-14 sm:py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <h2 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                Why Google Maps short links sometimes fail to open
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                When you tap Share in Google Maps, the app typically generates a
                compact <code className="font-mono text-xs">maps.app.goo.gl</code>{" "}
                redirect URL (or older{" "}
                <code className="font-mono text-xs">goo.gl/maps</code> links).
                While these short URLs work in most situations, they rely on
                intermediate redirect servers and mobile deep-linking handlers
                that do not always behave reliably everywhere.
              </p>
              <Link
                href="/why-google-maps-links-are-not-opening"
                className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[var(--accent)] hover:underline"
              >
                <span>Read the full breakdown</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 md:col-span-7">
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  In-app browser &amp; webview stalls
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Messaging apps and social platforms often open links in
                  restricted embedded webviews where{" "}
                  <code className="font-mono">maps.app.goo.gl</code> redirects
                  can hang on a blank loading screen.
                </p>
              </div>

              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Cross-device handoff friction
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Short links created on iOS or Android sometimes trigger app
                  routing prompts or lose context when opened on desktop
                  browsers or privacy-hardened devices.
                </p>
              </div>

              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Opaque destination before clicking
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                  A shortened Google Maps URL hides whether it points to a
                  specific business, a dropped pin, driving directions, or a
                  generic search until the redirect completes.
                </p>
              </div>

              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Extra sharing &amp; tracking parameters
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Expanded share URLs often carry extra query parameters such as{" "}
                  <code className="font-mono">g_ep</code>,{" "}
                  <code className="font-mono">entry</code>, and{" "}
                  <code className="font-mono">skid</code> that clutter notes,
                  calendar invites, and documentation.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How MapFix Works */}
      <section
        id="how-it-works"
        className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] py-14 sm:py-16"
      >
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              How MapFix resolves and converts links
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              MapFix acts as a transparent server-side Google Maps URL converter
              with strict validation at every step.
            </p>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5">
              <div className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-md bg-[var(--accent-soft)] text-sm font-bold text-[var(--accent)]">
                1
              </div>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                Validate &amp; classify the URL
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Your input is checked with a strict HTTPS allowlist covering
                only Google Maps domains. Non-Maps Google URLs, deceptive
                lookalike hosts, credentials, and unsafe schemes are rejected.
              </p>
            </div>

            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5">
              <div className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-md bg-[var(--accent-soft)] text-sm font-bold text-[var(--accent)]">
                2
              </div>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                Resolve redirects safely
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                For short links, the Node.js backend follows HTTP redirects
                manually with bounded hops, timeouts, and DNS verification—never
                following redirects off approved Google Maps domains.
              </p>
            </div>

            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5">
              <div className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-md bg-[var(--accent-soft)] text-sm font-bold text-[var(--accent)]">
                3
              </div>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                Preserve semantics &amp; clean clutter
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                MapFix identifies whether the destination is a Place,
                Directions, Search, or Dropped Pin, preserves Place IDs and
                coordinates, removes tracking parameters, and verifies the final
                link.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Supported Formats & Manual Fallback */}
      <section className="border-b border-[var(--border-subtle)] py-14 sm:py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h2 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                Supported Google Maps URL formats
              </h2>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                MapFix accepts shortened and full Google Maps links and rejects
                arbitrary non-Maps URLs.
              </p>

              <div className="mt-6 space-y-3">
                {SUPPORTED_FORMATS.map((item) => (
                  <div
                    key={item.domain}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
                        <Link2
                          className="h-4 w-4 text-[var(--accent)]"
                          aria-hidden="true"
                        />
                        {item.domain}
                      </span>
                      <code className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-xs text-[var(--text-secondary)]">
                        {item.example}
                      </code>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {item.purpose}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                  <MapPinned
                    className="h-4 w-4 text-[var(--accent)]"
                    aria-hidden="true"
                  />
                  <span>How to share a direct Google Maps link manually</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                  If Google blocks an automated lookup or a short link has
                  expired, you can get a direct URL straight from Google Maps:
                </p>
                <ol className="mt-4 list-decimal space-y-2.5 pl-4 text-xs leading-relaxed text-[var(--text-secondary)]">
                  <li>
                    Open the location, dropped pin, or route in Google Maps on
                    desktop or mobile.
                  </li>
                  <li>
                    On desktop, copy the full{" "}
                    <code className="font-mono">https://www.google.com/maps/...</code>{" "}
                    address directly from your browser&apos;s address bar.
                  </li>
                  <li>
                    On mobile, tap <strong className="text-[var(--text-primary)]">Share &rarr; Copy link</strong>,
                    open it once in your browser, or paste it into MapFix to
                    expand and clean it before sending.
                  </li>
                </ol>

                <div className="mt-5 space-y-2 border-t border-[var(--border-subtle)] pt-4">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Helpful guides
                  </p>
                  <ul className="space-y-1.5 text-xs">
                    <li>
                      <Link
                        href="/how-to-fix-google-maps-links"
                        className="text-[var(--accent)] hover:underline"
                      >
                        How to fix Google Maps short links step by step
                      </Link>
                    </li>
                    <li>
                      <Link
                        href="/how-to-share-direct-google-maps-links"
                        className="text-[var(--accent)] hover:underline"
                      >
                        How to share clean, direct Google Maps links
                      </Link>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section
        id="faq"
        className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] py-14 sm:py-16"
      >
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Frequently Asked Questions
          </h2>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Technical details about how MapFix expands Google Maps links, device
            compatibility, and privacy.
          </p>

          <dl className="mt-8 divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
            {FAQS.map((faq) => (
              <div key={faq.question} className="p-5 sm:p-6">
                <dt className="text-sm font-semibold text-[var(--text-primary)] sm:text-base">
                  {faq.question}
                </dt>
                <dd className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {faq.answer}
                </dd>
              </div>
            ))}
          </dl>

          <p className="mt-6 text-xs text-[var(--text-muted)]">
            Canonical tool URL:{" "}
            <span className="font-mono">{absoluteUrl("/")}</span>
          </p>
        </div>
      </section>
    </>
  );
}
