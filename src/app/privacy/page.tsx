import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MapLinkFixer } from "@/components/MapLinkFixer";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "MapFix Privacy Policy: how submitted Google Maps links are processed transiently without user accounts, tracking cookies, or persistent databases.",
  alternates: {
    canonical: "/privacy",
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
        <span>Back to MapFix tool</span>
      </Link>

      <article className="mt-6 space-y-6">
        <header className="space-y-2">
          <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            Privacy Policy
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Last updated: November 2026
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
            When you submit a Google Maps URL to MapFix, the URL is processed
            on our server solely to validate the domain, resolve HTTP redirects
            when needed, inspect the destination structure, and return a clean
            direct URL to your browser.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            2. No database storage or user accounts
          </h2>
          <p>
            MapFix does not require an account or login, and it does not
            intentionally store submitted links, resolved destinations, or user
            browsing history in any database or persistent storage.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            3. No advertising trackers or analytics cookies
          </h2>
          <p>
            MapFix does not use advertising trackers, third-party marketing
            pixels, or cookie-based analytics. We use privacy-friendly,
            cookieless Vercel Web Analytics solely to measure aggregate page
            views without storing personal profiles or submitted link URLs. Your
            light/dark theme preference is stored locally in your own browser
            via <code className="font-mono text-xs">localStorage</code> and is
            never sent to our server.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            4. Server infrastructure and technical metadata
          </h2>
          <p>
            MapFix is designed for stateless hosting (such as Vercel). Our API
            uses transient in-memory rate limiting per IP address to prevent
            abuse. Standard cloud hosting and network infrastructure providers
            may temporarily process technical request metadata (such as IP
            addresses, timestamps, and HTTP headers) according to their own
            operational and security logs.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            5. Third-party Google infrastructure
          </h2>
          <p>
            To resolve shortened links (such as{" "}
            <code className="font-mono text-xs">maps.app.goo.gl</code> or{" "}
            <code className="font-mono text-xs">goo.gl/maps</code>), our server
            sends an outbound HTTPS request to Google&apos;s servers containing
            the short link path you submitted. Google&apos;s infrastructure
            receives that request during resolution and handles it under
            Google&apos;s own privacy policies. When you click{" "}
            <strong className="text-[var(--text-primary)]">
              Open in Google Maps
            </strong>
            , your browser connects directly to Google Maps.
          </p>
        </section>

        <p className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-xs leading-relaxed text-[var(--text-muted)]">
          MapFix is an independent utility and is not affiliated with, endorsed
          by, or sponsored by Google LLC.
        </p>
      </article>
    </div>
  );
}
