import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BulkShowcaseAndWaitlist } from "@/components/BulkShowcaseAndWaitlist";
import { INDEPENDENT_TRADEMARK_DISCLAIMER, SITE_BRAND } from "@/lib/site";

const TITLE = "Bulk CSV & JSON API";
const DESCRIPTION =
  "Convert spreadsheets of Google Maps and Apple Maps links or automate location parsing via REST API. Direct Google links, Apple Maps links, coordinates, and Plus Codes.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: "/bulk",
  },
  openGraph: {
    type: "website",
    title: `${TITLE} | ${SITE_BRAND}`,
    description: DESCRIPTION,
    url: "/bulk",
  },
  twitter: {
    card: "summary_large_image",
    title: `${TITLE} | ${SITE_BRAND}`,
    description: DESCRIPTION,
  },
};

export default function BulkEarlyAccessPage() {
  return (
    <>
      <section className="topo-grid-bg border-b border-[var(--border-subtle)] py-10 sm:py-14">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent)] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to MapFix</span>
          </Link>

          <div className="mt-5 max-w-2xl space-y-2.5">
            <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl sm:leading-[1.12]">
              Convert spreadsheets of Maps links, or call an API.
            </h1>
            <p className="text-base leading-relaxed text-[var(--text-secondary)]">
              Upload a CSV or send a batch of Google Maps and Apple Maps URLs.
              Get direct Google links, Apple Maps links, coordinates, and Plus
              Codes back. Single-link conversion on the main page stays free and
              open-source.
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <BulkShowcaseAndWaitlist />

        <section
          aria-label="How bulk processing works"
          className="mt-14 border-t border-[var(--border-subtle)] pt-10"
        >
          <div className="grid gap-8 sm:grid-cols-2">
            <div className="space-y-2">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                How batch jobs run
              </h2>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Short links (<code className="font-mono">maps.app.goo.gl</code>,{" "}
                <code className="font-mono">goo.gl/maps</code>) resolve
                asynchronously through a paced queue with caching so large
                spreadsheets do not hit upstream rate limits. Full Google Maps
                and Apple Maps URLs parse locally with no outbound requests.
              </p>
            </div>

            <div className="space-y-2">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                Same validation rules
              </h2>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Viewport-only centers (<code className="font-mono">/@lat,lng</code>,{" "}
                <code className="font-mono">center=</code>,{" "}
                <code className="font-mono">sll=</code>) and provider-only IDs
                are flagged explicitly in the status column rather than turned
                into guessed pins or Plus Codes.
              </p>
            </div>
          </div>

          <p className="mt-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-xs leading-relaxed text-[var(--text-muted)]">
            {INDEPENDENT_TRADEMARK_DISCLAIMER}
          </p>
        </section>
      </div>
    </>
  );
}
