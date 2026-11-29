import Link from "next/link";
import { GITHUB_REPO_URL, SITE_NAME } from "@/lib/site";

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-md space-y-2">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              {SITE_NAME}
            </p>
            <p className="text-xs leading-relaxed text-[var(--text-muted)]">
              MapFix is an independent utility and is not affiliated with,
              endorsed by, or sponsored by Google LLC.
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Open-source software released under the MIT License. &copy; {year}{" "}
              MapFix Contributors.
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="grid grid-cols-2 gap-x-8 gap-y-2.5 text-sm sm:grid-cols-3"
          >
            <Link
              href="/about"
              className="text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              About MapFix
            </Link>
            <Link
              href="/#how-it-works"
              className="text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              How It Works
            </Link>
            <Link
              href="/how-to-fix-google-maps-links"
              className="text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              Fix Guide
            </Link>
            <Link
              href="/privacy"
              className="text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms"
              className="text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              Terms of Use
            </Link>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              GitHub
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
