import Link from "next/link";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { MapLinkFixer } from "@/components/MapLinkFixer";
import { absoluteUrl, getSiteUrl, SITE_NAME } from "@/lib/site";

const FAQS = [
  {
    question: "Why is my Google Maps link not opening?",
    answer:
      "Most Google Maps links open normally, but shortened maps.app.goo.gl or legacy goo.gl/maps links can stall inside in-app browsers, messaging apps, corporate proxies, or mobile app handoffs when the intermediate redirect fails to complete.",
  },
  {
    question: "Why does maps.app.goo.gl keep loading?",
    answer:
      "A maps.app.goo.gl URL has to complete one or more HTTP redirects and app-link checks before loading the map destination. If a browser webview or network filter blocks that redirect, the page stays stuck loading.",
  },
  {
    question: "How do I convert a Google Maps short link into a full URL?",
    answer:
      "Paste your maps.app.goo.gl or goo.gl/maps URL into MapFix and select Fix Maps Link. MapFix resolves the redirect on the server, checks the destination structure, removes sharing clutter, and gives you a direct google.com/maps link to copy.",
  },
  {
    question: "Does MapFix work on iPhone and Android?",
    answer:
      "Yes. MapFix runs in Safari, Chrome, and any modern mobile or desktop browser on iOS, Android, macOS, Windows, and Linux—no app install or extension needed.",
  },
  {
    question: "Is MapFix free and do I need an extension or Google API key?",
    answer:
      "Yes, MapFix is free and open-source (MIT License). It works directly in your browser without any extension, account, or Google Maps API key.",
  },
  {
    question: "Does MapFix store my submitted links?",
    answer:
      "No. MapFix has no database and does not save submitted links or browsing history. Links are processed transiently in memory, though standard hosting infrastructure may briefly process technical request metadata for routing and rate limiting.",
  },
  {
    question: "What happens if Google refuses to resolve a link?",
    answer:
      "If Google returns an access denial, CAPTCHA, consent wall, or timeout, MapFix reports the rejection honestly without inventing a destination. You can still open Google Maps directly and use Share → Copy link.",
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

      {/* Editorial Reference & Verification Model */}
      <section
        id="how-it-works"
        className="border-b border-[var(--border-subtle)] py-12 sm:py-16"
      >
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="space-y-4 md:col-span-7">
              <h2 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
                Why short Maps links stall—and what MapFix changes
              </h2>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                Short links from <code className="font-mono text-xs">maps.app.goo.gl</code>{" "}
                or legacy <code className="font-mono text-xs">goo.gl/maps</code>{" "}
                rely on intermediate redirects and mobile app-handoff checks.
                Inside messaging webviews, privacy filters, or cross-device
                shares, that redirect chain can stall on a blank screen.
              </p>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                MapFix resolves the redirect server-side over HTTPS, confirms
                every hop stays on official Google Maps domains, keeps Place
                IDs, coordinates, and directions intact, and strips sharing
                clutter like <code className="font-mono text-xs">g_ep</code>,{" "}
                <code className="font-mono text-xs">entry</code>, and{" "}
                <code className="font-mono text-xs">shh</code>.
              </p>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 font-mono text-xs">
                <div className="text-[var(--text-muted)]">
                  Before: https://maps.app.goo.gl/HN1qBQ8...
                </div>
                <div className="mt-1.5 text-[var(--accent)] break-all">
                  After: https://www.google.com/maps?q=...&amp;ftid=0x...
                </div>
              </div>

              <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-sm">
                <Link
                  href="/how-to-fix-google-maps-links"
                  className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
                >
                  <span>Step-by-step fix guide</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href="/why-google-maps-links-are-not-opening"
                  className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
                >
                  <span>Why links fail to open</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href="/how-to-share-direct-google-maps-links"
                  className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
                >
                  <span>Share direct links manually</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="space-y-4 border-t border-[var(--border-subtle)] pt-6 md:col-span-5 md:border-t-0 md:border-l md:pt-0 md:pl-8">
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
                <p className="pb-2.5 pr-4 sm:pr-8 text-sm leading-relaxed text-[var(--text-secondary)]">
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
