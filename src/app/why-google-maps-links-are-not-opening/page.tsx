import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MapLinkFixer } from "@/components/MapLinkFixer";

export const metadata: Metadata = {
  title: "Why Google Maps Links Are Not Opening",
  description:
    "Understand why maps.app.goo.gl and goo.gl/maps short links sometimes hang, fail to redirect, or break across iOS, Android, and desktop browsers.",
  alternates: {
    canonical: "/why-google-maps-links-are-not-opening",
  },
  openGraph: {
    title: "Why Google Maps Links Are Not Opening | MapFix",
    description:
      "Common technical reasons Google Maps short links stall or fail to redirect, and how direct URLs help.",
    url: "/why-google-maps-links-are-not-opening",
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
        <span>Back to MapFix tool</span>
      </Link>

      <article className="mt-6 space-y-8">
        <header className="space-y-3">
          <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            Why Google Maps Links Are Not Opening
          </h1>
          <p className="text-base leading-relaxed text-[var(--text-secondary)]">
            Google Maps short links work reliably in most everyday scenarios,
            yet users regularly run into situations where a{" "}
            <code className="font-mono text-sm">maps.app.goo.gl</code> link
            never finishes loading, opens a blank screen, or fails to launch the
            map. Understanding what happens behind a short link makes it clear
            why direct URLs are more resilient.
          </p>
        </header>

        <section aria-label="Interactive Google Maps link fixer">
          <MapLinkFixer variant="compact" />
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            1. Multi-hop redirects and Dynamic Link routing
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Unlike a direct{" "}
            <code className="font-mono">www.google.com/maps/place/...</code>{" "}
            URL, a <code className="font-mono">maps.app.goo.gl</code> address
            contains no place name or coordinates on its own. Your browser or
            app must reach Google&apos;s link-routing infrastructure first,
            receive an HTTP redirect, and sometimes evaluate universal-link /
            App Link rules to decide whether to open a browser tab or native
            app. If any step in that handoff stalls, the link appears broken.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            2. Embedded in-app browsers (WhatsApp, Instagram, Slack, Gmail)
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Many mobile apps intercept taps and open URLs inside a lightweight
            sandboxed webview instead of Safari or Chrome. Those webviews
            frequently mishandle universal link redirects or block custom app
            schemes, leaving <code className="font-mono">maps.app.goo.gl</code>{" "}
            spinning indefinitely.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            3. Privacy blockers, VPNs, and corporate firewalls
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Some DNS-level ad blockers, enterprise firewalls, and strict content
            blockers treat link shortener domains such as{" "}
            <code className="font-mono">goo.gl</code> or{" "}
            <code className="font-mono">app.goo.gl</code> differently from{" "}
            <code className="font-mono">www.google.com</code>. When the
            shortener host is throttled or filtered, the underlying location is
            unreachable unless you expand the link first.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            4. Legacy <code className="font-mono">goo.gl/maps</code> deprecation
            edge cases
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Older <code className="font-mono">goo.gl/maps</code> links found in
            blogs, event pages, and saved bookmarks rely on legacy redirect
            behavior. Expanding older short links into canonical{" "}
            <code className="font-mono">www.google.com/maps</code> URLs keeps
            archived documentation and itineraries working long-term.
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
                How to fix Google Maps short links step by step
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
