import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MapLinkFixer } from "@/components/MapLinkFixer";
import { INDEPENDENT_TRADEMARK_DISCLAIMER, SITE_BRAND } from "@/lib/site";

const TITLE = "Privacy Policy";
const DESCRIPTION =
  "Privacy Policy for MapFix – Google Maps Link Fixer: how submitted URLs are processed transiently without user accounts, tracking cookies, or persistent databases.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: "/privacy",
  },
  openGraph: {
    type: "website",
    title: `${TITLE} | ${SITE_BRAND}`,
    description: DESCRIPTION,
    url: "/privacy",
  },
  twitter: {
    card: "summary_large_image",
    title: `${TITLE} | ${SITE_BRAND}`,
    description: DESCRIPTION,
  },
};

export default function PrivacyPage() {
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
        <header className="space-y-2">
          <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            Privacy Policy
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Last updated: January 2027
          </p>
        </header>

        <section aria-label="Interactive Google Maps link fixer">
          <MapLinkFixer variant="compact" />
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            1. How submitted links are processed
          </h2>
          <p>
            When you submit a Google Maps or Apple Maps URL to {SITE_BRAND}, the
            URL is processed on our server solely to validate the domain,
            resolve HTTP redirects when needed, inspect the destination
            structure, and return a clean direct URL to your browser.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            2. No database storage for links &amp; optional Early Access waitlist
          </h2>
          <p>
            MapFix does not require an account or login, and it does not
            intentionally store submitted Google Maps links, resolved
            destinations, or browsing history in any database or persistent
            storage. If you voluntarily submit your email and workflow
            preferences on the optional{" "}
            <Link
              href="/bulk"
              className="font-medium text-[var(--accent)] hover:underline"
            >
              Bulk CSV &amp; API Early Access
            </Link>{" "}
            waitlist, that information is used solely to contact you when Early
            Access launches and is never sold or shared with advertisers.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            3. Analytics, cookies, and tracking
          </h2>
          <p>
            MapFix does not use advertising trackers, third-party marketing
            pixels, cross-site tracking, or marketing or analytics cookies. We
            use cookieless{" "}
            <a
              href="https://vercel.com/docs/analytics/privacy-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[var(--accent)] hover:underline"
            >
              Vercel Web Analytics
            </a>{" "}
            to measure aggregate page views, referrers, and basic browser/device
            metrics without storing cookies, personal profiles, or submitted
            Google Maps URLs. Your light/dark theme preference is stored locally
            in your own browser via{" "}
            <code className="font-mono text-xs">localStorage</code> and is never
            sent to our server.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            4. Server infrastructure and technical metadata
          </h2>
          <p>
            MapFix runs on stateless serverless hosting (Vercel). Our API uses
            a lightweight per-instance in-memory rate limiter per IP address to
            mitigate bursts (note that in-memory state is local to each active
            serverless instance rather than globally shared). Standard cloud
            hosting and network infrastructure providers may temporarily process
            technical request metadata (such as IP addresses, timestamps, and
            HTTP headers) according to their own operational and security logs.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            5. Third-party Google &amp; Apple infrastructure
          </h2>
          <p>
            To resolve shortened links (such as{" "}
            <code className="font-mono text-xs">maps.app.goo.gl</code>,{" "}
            <code className="font-mono text-xs">goo.gl/maps</code>, or{" "}
            <code className="font-mono text-xs">maps.apple/p/...</code>), our
            server sends an outbound HTTPS request to Google&apos;s or
            Apple&apos;s servers containing the short link path you submitted.
            Full <code className="font-mono text-xs">google.com/maps</code> and{" "}
            <code className="font-mono text-xs">maps.apple.com</code> links are
            parsed locally without contacting Google or Apple. When you click{" "}
            <strong className="text-[var(--text-primary)]">
              Open in Maps
            </strong>{" "}
            or{" "}
            <strong className="text-[var(--text-primary)]">
              Open in Apple Maps
            </strong>
            , your browser connects directly to that provider.
          </p>
        </section>

        <p className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-xs leading-relaxed text-[var(--text-muted)]">
          {INDEPENDENT_TRADEMARK_DISCLAIMER}
        </p>
      </article>
    </div>
  );
}
