import Link from "next/link";
import {
  GITHUB_REPO_URL,
  INDEPENDENT_TRADEMARK_DISCLAIMER,
  SITE_BRAND,
} from "@/lib/site";

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-md space-y-2">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              {SITE_BRAND}
            </p>
            <p className="text-xs leading-relaxed text-[var(--text-muted)]">
              {INDEPENDENT_TRADEMARK_DISCLAIMER}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Open-source software released under the MIT License. &copy; {year}{" "}
              MapFix Contributors.
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3 sm:gap-x-8"
          >
            <Link
              href="/bulk?from=footer"
              className="inline-flex min-h-10 items-center text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] sm:min-h-8"
            >
              Bulk CSV &amp; API
            </Link>
            <Link
              href="/about"
              className="inline-flex min-h-10 items-center text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] sm:min-h-8"
            >
              About MapFix
            </Link>
            <Link
              href="/#how-it-works"
              className="inline-flex min-h-10 items-center text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] sm:min-h-8"
            >
              How It Works
            </Link>
            <Link
              href="/apple-maps-to-google-maps"
              className="inline-flex min-h-10 items-center text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] sm:min-h-8"
            >
              Apple &harr; Google
            </Link>
            <Link
              href="/how-to-fix-google-maps-links"
              className="inline-flex min-h-10 items-center text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] sm:min-h-8"
            >
              Fix Guide
            </Link>
            <Link
              href="/privacy"
              className="inline-flex min-h-10 items-center text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] sm:min-h-8"
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms"
              className="inline-flex min-h-10 items-center text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] sm:min-h-8"
            >
              Terms of Use
            </Link>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] sm:min-h-8"
            >
              GitHub
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
