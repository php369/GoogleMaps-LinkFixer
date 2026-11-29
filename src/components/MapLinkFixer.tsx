"use client";

import { useId, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import type {
  DestinationType,
  DestinationVerificationStatus,
  ExtractedDestination,
} from "@/lib/maps/types";

interface ApiSuccessResponse {
  success: true;
  classification: string;
  originalUrl: string;
  resolvedUrl: string;
  directUrl: string;
  destinationType: DestinationType;
  verificationStatus: DestinationVerificationStatus;
  placeVerificationNote: string;
  extracted: ExtractedDestination;
  redirectCount: number;
}

interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    suggestion?: string;
  };
}

type ApiResponse = ApiSuccessResponse | ApiErrorResponse;

interface MapLinkFixerProps {
  variant?: "hero" | "compact";
}

const DESTINATION_LABELS: Record<
  DestinationType,
  { label: string; icon: typeof MapPin }
> = {
  place: { label: "Place", icon: MapPin },
  directions: { label: "Directions", icon: Navigation },
  search: { label: "Search", icon: Search },
  coordinates: { label: "Coordinates / Dropped Pin", icon: Compass },
  other: { label: "Other Maps destination", icon: MapPin },
};

const SUPPORTED_FORMATS = [
  "https://maps.app.goo.gl/...",
  "https://goo.gl/maps/...",
  "https://www.google.com/maps/...",
  "https://maps.google.com/...",
];

export function MapLinkFixer({ variant = "hero" }: MapLinkFixerProps) {
  const inputId = useId();
  const helperId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const [urlInput, setUrlInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<ApiSuccessResponse | null>(null);
  const [errorState, setErrorState] = useState<{
    code?: string;
    message: string;
    suggestion?: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isLoading) return;

    const trimmed = urlInput.trim();
    if (!trimmed) {
      setResult(null);
      setErrorState({
        code: "INVALID_URL",
        message: "Please paste a Google Maps link before submitting.",
        suggestion:
          "Supported links start with https://maps.app.goo.gl/, https://goo.gl/maps/, https://www.google.com/maps/, or https://maps.google.com/.",
      });
      inputRef.current?.focus();
      return;
    }

    setIsLoading(true);
    setErrorState(null);
    setResult(null);
    setCopied(false);

    try {
      const response = await fetch("/api/fix", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url: trimmed }),
      });

      let payload: ApiResponse;
      try {
        payload = (await response.json()) as ApiResponse;
      } catch {
        setErrorState({
          code: "UNEXPECTED_RESPONSE",
          message:
            "The server returned an unreadable response. Please try again.",
        });
        return;
      }

      if (!payload.success) {
        setErrorState({
          code: payload.error.code,
          message: payload.error.message,
          suggestion: payload.error.suggestion,
        });
        return;
      }

      setResult(payload);
    } catch {
      setErrorState({
        code: "NETWORK_ERROR",
        message:
          "Unable to reach the MapFix resolver. Check your internet connection and try again.",
        suggestion:
          "If your network connection is unstable, you can also open Google Maps directly and use Share > Copy link.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.directUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      // Clipboard API fallback for older or restricted browser contexts
      const textarea = document.createElement("textarea");
      textarea.value = result.directUrl;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "absolute";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    }
  };

  const handleReset = () => {
    setUrlInput("");
    setResult(null);
    setErrorState(null);
    setCopied(false);
    inputRef.current?.focus();
  };

  const DestMeta = result ? DESTINATION_LABELS[result.destinationType] : null;
  const DestIcon = DestMeta?.icon ?? MapPin;

  return (
    <div
      className={
        variant === "hero"
          ? "rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-sm sm:p-7"
          : "rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-5"
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-3">
        <label
          htmlFor={inputId}
          className="block text-sm font-semibold text-[var(--text-primary)]"
        >
          Google Maps URL
        </label>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <input
              ref={inputRef}
              id={inputId}
              name="url"
              type="url"
              inputMode="url"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-describedby={helperId}
              aria-invalid={errorState ? "true" : "false"}
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Paste your Google Maps link here..."
              className="h-12 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] pr-10 pl-3.5 font-mono text-sm text-[var(--text-primary)] placeholder:font-sans placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
            />
            {urlInput.length > 0 && !isLoading && (
              <button
                type="button"
                onClick={() => {
                  setUrlInput("");
                  inputRef.current?.focus();
                }}
                aria-label="Clear URL input"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={isLoading}
            aria-busy={isLoading}
            className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Resolving...</span>
              </>
            ) : (
              <>
                <span>Fix Maps Link</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        </div>

        <div id={helperId} className="pt-1">
          <p className="text-xs text-[var(--text-muted)]">
            Supported examples:{" "}
            <span className="inline-flex flex-wrap gap-x-2 gap-y-1 font-mono text-[11px] text-[var(--text-secondary)]">
              {SUPPORTED_FORMATS.map((fmt) => (
                <code
                  key={fmt}
                  className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5"
                >
                  {fmt}
                </code>
              ))}
            </span>
          </p>
        </div>
      </form>

      {/* Live region for screen readers */}
      <div className="sr-only" aria-live="polite">
        {isLoading
          ? "Resolving your Google Maps link."
          : result
            ? "Google Maps link resolved successfully."
            : errorState
              ? `Error: ${errorState.message}`
              : ""}
      </div>

      {/* Error Panel */}
      {errorState && (
        <div
          role="alert"
          className="mt-5 rounded-lg border border-red-300 bg-red-50/90 p-4 text-red-950 dark:border-red-900/60 dark:bg-red-950/35 dark:text-red-100"
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold">{errorState.message}</p>
                {errorState.code && (
                  <span className="rounded bg-red-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-red-800 dark:bg-red-900/60 dark:text-red-200">
                    {errorState.code}
                  </span>
                )}
              </div>
              {errorState.suggestion && (
                <p className="text-xs leading-relaxed text-red-900/90 dark:text-red-200/90">
                  {errorState.suggestion}
                </p>
              )}
              <div className="rounded-md border border-red-200/80 bg-white/70 p-2.5 text-xs text-red-950 dark:border-red-900/50 dark:bg-black/20 dark:text-red-100">
                <span className="font-semibold">Manual alternative:</span> Open
                Google Maps on your phone or browser, tap{" "}
                <span className="font-medium">Share &rarr; Copy link</span> (or
                copy the full URL from the address bar), and try pasting that
                link.
              </div>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-900 transition-colors hover:bg-red-100 dark:border-red-800 dark:bg-red-950/50 dark:text-red-100 dark:hover:bg-red-900/60"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Try another link
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Success Result Panel */}
      {result && DestMeta && (
        <div
          aria-label="Resolved Google Maps link result"
          className="mt-5 space-y-4 rounded-lg border border-emerald-300/80 bg-emerald-50/50 p-4 dark:border-emerald-800/60 dark:bg-emerald-950/20 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
              <span>
                {result.verificationStatus === "verified"
                  ? "Direct Google Maps link ready"
                  : "Google Maps link processed (partial details)"}
              </span>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)]">
              <DestIcon className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
              {DestMeta.label}
            </span>
          </div>

          {/* Direct URL Display */}
          <div className="space-y-1.5">
            <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Clean Direct Link
            </p>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 font-mono text-xs break-all text-[var(--text-primary)] sm:text-[13px]">
              {result.directUrl}
            </div>
          </div>

          {/* Extracted Metadata Grid */}
          <dl className="grid gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs sm:grid-cols-2">
            <div className="min-w-0">
              <dt className="font-medium text-[var(--text-muted)]">
                Original Submitted URL
              </dt>
              <dd
                title={result.originalUrl}
                className="mt-0.5 truncate font-mono text-[var(--text-secondary)]"
              >
                {result.originalUrl}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="font-medium text-[var(--text-muted)]">
                Resolved Destination URL
              </dt>
              <dd
                title={result.resolvedUrl}
                className="mt-0.5 truncate font-mono text-[var(--text-secondary)]"
              >
                {result.resolvedUrl}
              </dd>
            </div>
            {result.extracted.placeName && (
              <div className="min-w-0">
                <dt className="font-medium text-[var(--text-muted)]">
                  Place Name (from URL)
                </dt>
                <dd className="mt-0.5 truncate font-medium text-[var(--text-primary)]">
                  {result.extracted.placeName}
                </dd>
              </div>
            )}
            {result.extracted.placeId && (
              <div className="min-w-0">
                <dt className="font-medium text-[var(--text-muted)]">Place ID</dt>
                <dd className="mt-0.5 truncate font-mono text-[var(--text-primary)]">
                  {result.extracted.placeId}
                </dd>
              </div>
            )}
            {result.extracted.coordinates && (
              <div className="min-w-0">
                <dt className="font-medium text-[var(--text-muted)]">
                  Coordinates
                </dt>
                <dd className="mt-0.5 font-mono text-[var(--text-primary)]">
                  {result.extracted.coordinates.lat.toFixed(6)},{" "}
                  {result.extracted.coordinates.lng.toFixed(6)}
                </dd>
              </div>
            )}
            {result.extracted.directions?.destination && (
              <div className="min-w-0 sm:col-span-2">
                <dt className="font-medium text-[var(--text-muted)]">Route</dt>
                <dd className="mt-0.5 text-[var(--text-primary)]">
                  {result.extracted.directions.origin
                    ? `${result.extracted.directions.origin} → `
                    : ""}
                  {result.extracted.directions.destination}
                </dd>
              </div>
            )}
            {result.extracted.query && !result.extracted.coordinates && (
              <div className="min-w-0">
                <dt className="font-medium text-[var(--text-muted)]">Query</dt>
                <dd className="mt-0.5 truncate text-[var(--text-primary)]">
                  {result.extracted.query}
                </dd>
              </div>
            )}
          </dl>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  <span>Copy Fixed Link</span>
                </>
              )}
            </button>

            <a
              href={result.directUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <span>Open in Google Maps</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Fix Another Link</span>
            </button>
          </div>

          <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-[var(--text-muted)]">
            <ShieldCheck
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]"
              aria-hidden="true"
            />
            <span>{result.placeVerificationNote}</span>
          </p>
        </div>
      )}
    </div>
  );
}
