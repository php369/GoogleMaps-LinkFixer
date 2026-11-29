import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MapLinkFixer } from "@/components/MapLinkFixer";

export const metadata: Metadata = {
  title: "Terms of Use",
  description:
    "Terms of Use for MapFix, an independent open-source Google Maps link resolver and converter.",
  alternates: {
    canonical: "/terms",
  },
};

export default function TermsPage() {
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
            Terms of Use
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
            1. Independent utility &amp; no Google affiliation
          </h2>
          <p>
            MapFix is an independent utility and is not affiliated with,
            endorsed by, or sponsored by Google LLC. &ldquo;Google Maps&rdquo; is
            a trademark of Google LLC, referenced strictly to describe URL
            compatibility.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            2. No guarantee of link resolution or place verification
          </h2>
          <p>
            MapFix is provided &ldquo;as is&rdquo; without warranties of any
            kind. Because short-link resolution depends on external third-party
            responses from Google infrastructure, MapFix cannot guarantee that
            every shortened link will resolve successfully or remain available
            over time. Furthermore, MapFix verifies URL structure only and does
            not independently verify whether any real-world business or location
            exists or is currently open.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            3. Acceptable use
          </h2>
          <p>
            You agree to use MapFix only for resolving legitimate Google Maps
            URLs for personal, informational, or everyday sharing purposes. You
            must not send automated high-volume traffic, attempt to bypass rate
            limits, probe internal infrastructure, or submit malicious payloads
            to the <code className="font-mono text-xs">/api/fix</code> endpoint.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            4. Service availability &amp; open-source license
          </h2>
          <p>
            MapFix may be modified, rate-limited, or discontinued at any time
            without notice. The source code is made available under the MIT
            License, allowing you to inspect, fork, or self-host your own
            instance.
          </p>
        </section>
      </article>
    </div>
  );
}
