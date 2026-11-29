import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MapLinkFixer } from "@/components/MapLinkFixer";
import { GITHUB_REPO_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "About MapFix",
  description:
    "Learn about MapFix, an independent open-source utility for converting Google Maps short links into clean, direct, shareable URLs.",
  alternates: {
    canonical: "/about",
  },
};

export default function AboutPage() {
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
        <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl">
          About MapFix
        </h1>

        <p className="text-base leading-relaxed text-[var(--text-secondary)]">
          MapFix is a free, open-source web utility built to make sharing
          Google Maps locations more reliable. When a{" "}
          <code className="font-mono text-sm">maps.app.goo.gl</code> or{" "}
          <code className="font-mono text-sm">goo.gl/maps</code> short link
          hangs or behaves inconsistently across devices and browsers, MapFix
          resolves it server-side and returns a clean, direct{" "}
          <code className="font-mono text-sm">www.google.com/maps</code> link.
        </p>

        <section aria-label="Interactive Google Maps link fixer">
          <MapLinkFixer variant="compact" />
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            Design principles
          </h2>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--text-secondary)]">
            <li>
              <strong className="text-[var(--text-primary)]">
                Zero accounts or tracking:
              </strong>{" "}
              No login, no database of submitted links, and no advertising
              cookies.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                Strict security boundaries:
              </strong>{" "}
              Every input and redirect hop is validated against an explicit
              Google Maps hostname allowlist with SSRF protections.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                Honest failure handling:
              </strong>{" "}
              If Google denies an automated request or a destination cannot be
              verified, MapFix never fabricates a result.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                Open source:
              </strong>{" "}
              The full codebase is publicly available under the MIT License on{" "}
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[var(--accent)] hover:underline"
              >
                GitHub
              </a>
              .
            </li>
          </ul>
        </section>

        <p className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-xs leading-relaxed text-[var(--text-muted)]">
          MapFix is an independent utility and is not affiliated with, endorsed
          by, or sponsored by Google LLC.
        </p>
      </article>
    </div>
  );
}
