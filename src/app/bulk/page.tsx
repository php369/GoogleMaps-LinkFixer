import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck, Layers, Cpu } from "lucide-react";
import { BulkShowcaseAndWaitlist } from "@/components/BulkShowcaseAndWaitlist";
import { INDEPENDENT_TRADEMARK_DISCLAIMER, SITE_BRAND } from "@/lib/site";

const TITLE = "Bulk CSV & JSON API (Early Access)";
const DESCRIPTION =
  "Convert spreadsheets of Google Maps or Apple Maps links or automate location normalization via JSON API—direct Google Maps URLs, Apple Maps alternatives, exact coordinates, and Plus Codes.";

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
            <span>Back to free single-link fixer</span>
          </Link>

          <div className="mt-5 max-w-2xl space-y-3">
            <span className="inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-semibold text-[var(--text-secondary)]">
              Early Access · Free Web Tool Stays Free &amp; Open Source
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl sm:leading-[1.12]">
              Fix and convert thousands of Maps links at once.
            </h1>
            <p className="text-base leading-relaxed text-[var(--text-secondary)]">
              Upload a CSV/Excel file or call a clean JSON API to expand{" "}
              <code className="font-mono text-sm">maps.app.goo.gl</code> links
              and convert both ways between Google Maps and Apple Maps—with
              verified coordinates and Open Location Codes (Plus Codes).
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <BulkShowcaseAndWaitlist />

        {/* Architectural Honesty & Open-Core Commitment */}
        <section
          aria-label="How bulk processing works"
          className="mt-14 border-t border-[var(--border-subtle)] pt-10"
        >
          <h2 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
            Built for accuracy, not guessed coordinates
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                <Layers className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <span>Async queue &amp; caching</span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Short-link batches run asynchronously with polite pacing and
                cached resolutions to avoid upstream Google rate-limit spikes.
                Full Google Maps URLs convert locally with zero upstream calls.
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                <ShieldCheck className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <span>Same strict validation</span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Viewport-only <code className="font-mono">/@lat,lng</code>{" "}
                centers and Google Place ID-only links are flagged honestly
                rather than turned into misleading Apple Maps pins or Plus
                Codes.
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                <Cpu className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <span>Open-core commitment</span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                MapFix&apos;s single-link web tool remains MIT open-source and
                free to use without an account. Hosted bulk queues and API keys
                fund ongoing maintenance and infrastructure.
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
