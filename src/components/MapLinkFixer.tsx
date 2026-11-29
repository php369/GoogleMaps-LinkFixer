"use client";

import { useId, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  ClipboardPaste,
  Compass,
  Copy,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import type {
  DestinationType,
  DestinationVerificationStatus,
  ExtractedDestination,
  ResolutionKind,
} from "@/lib/maps/types";

interface ApiSuccessResponse {
  success: true;
  classification: string;
  resolutionKind?: ResolutionKind;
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
  coordinates: { label: "Dropped Pin", icon: Compass },
  other: { label: "Maps Link", icon: MapPin },
};

function getStatusPresentation(res: ApiSuccessResponse): {
  label: string;
  badgeClass: string;
  dotClass: string;
  panelBorderClass: string;
} {
  if (res.verificationStatus === "incomplete") {
    return {
      label: "Incomplete",
      badgeClass:
        "bg-sky-50 text-sky-900 border-sky-200 dark:bg-sky-950/50 dark:text-sky-200 dark:border-sky-800/60",
      dotClass: "bg-sky-500",
      panelBorderClass:
        "border-sky-200/90 bg-sky-50/40 dark:border-sky-800/50 dark:bg-sky-950/15",
    };
  }

  if (res.verificationStatus === "accepted_unverified") {
    return {
      label:
        res.resolutionKind === "resolved"
          ? "Resolved · Unverified"
          : "Accepted · Unverified",
      badgeClass:
        "bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800/60",
      dotClass: "bg-amber-500",
      panelBorderClass:
        "border-amber-200/90 bg-amber-50/40 dark:border-amber-800/50 dark:bg-amber-950/15",
    };
  }

  return {
    label: res.resolutionKind === "resolved" ? "Resolved" : "Verified Structure",
    badgeClass:
      "bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800/60",
    dotClass: "bg-emerald-500",
    panelBorderClass:
      "border-emerald-200/90 bg-emerald-50/40 dark:border-emerald-800/50 dark:bg-emerald-950/15",
  };
}

export function MapLinkFixer({ variant = "hero" }: MapLinkFixerProps) {
  const inputId = useId();
  const helperId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [urlInput, setUrlInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<ApiSuccessResponse | null>(null);
  const [errorState, setErrorState] = useState<{
    code?: string;
    message: string;
    suggestion?: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const submitUrl = async (rawUrl: string) => {
    if (isLoading) return;

    const trimmed = rawUrl.trim();
    if (!trimmed) {
      setResult(null);
      setErrorState({
        code: "INVALID_URL",
        message: "Paste a Google Maps link first.",
        suggestion:
          "Example: https://maps.app.goo.gl/... or https://www.google.com/maps/...",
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
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
      });

      let payload: ApiResponse;
      try {
        payload = (await response.json()) as ApiResponse;
      } catch {
        setErrorState({
          code: "UNEXPECTED_RESPONSE",
          message: "Server returned an unreadable response. Try again.",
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
        message: "Could not reach MapFix. Check your connection and try again.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await submitUrl(urlInput);
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) {
        setUrlInput(text.trim());
        setErrorState(null);
        inputRef.current?.focus();
      }
    } catch {
      inputRef.current?.focus();
    }
  };

  const handleCopy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.directUrl);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = result.directUrl;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.top = "0";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopied(true);
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = setTimeout(() => setCopied(false), 2200);
  };

  const handleReset = () => {
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    setUrlInput("");
    setResult(null);
    setErrorState(null);
    setCopied(false);
    inputRef.current?.focus();
  };

  const DestMeta = result ? DESTINATION_LABELS[result.destinationType] : null;
  const DestIcon = DestMeta?.icon ?? MapPin;
  const statusUI = result ? getStatusPresentation(result) : null;

  return (
    <div
      className={
        variant === "hero"
          ? "surface-elevated rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:p-4"
          : "rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
      }
    >
      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor={inputId} className="sr-only">
          Google Maps URL
        </label>

        <div className="flex flex-col gap-2 sm:flex-row">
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
              className="h-12 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] pr-12 pl-3.5 font-mono text-base sm:text-sm text-[var(--text-primary)] placeholder:font-sans placeholder:text-[var(--text-muted)] transition-[border-color,box-shadow] duration-150 focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
            />
            {urlInput.length > 0 && !isLoading ? (
              <button
                type="button"
                onClick={handleReset}
                aria-label="Clear link"
                title="Clear link"
                className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
              >
                <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            ) : (
              !isLoading && (
                <button
                  type="button"
                  onClick={handlePasteFromClipboard}
                  aria-label="Paste from clipboard"
                  title="Paste from clipboard"
                  className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                >
                  <ClipboardPaste
                    className="h-4 w-4"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </button>
              )
            )}
          </div>

          <button
            type="submit"
            disabled={isLoading}
            aria-busy={isLoading}
            className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-white transition-[background-color,transform] duration-150 ease-[var(--ease-out-snappy)] hover:bg-[var(--accent-hover)] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            {isLoading ? (
              <>
                <Loader2
                  className="h-4 w-4 animate-spin"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <span>Resolving</span>
              </>
            ) : (
              <>
                <span>Fix Maps Link</span>
                <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </>
            )}
          </button>
        </div>

        <p
          id={helperId}
          className="mt-2 px-1 text-xs text-[var(--text-muted)]"
        >
          Works with{" "}
          <span className="font-mono text-[11px] text-[var(--text-secondary)]">
            maps.app.goo.gl
          </span>
          ,{" "}
          <span className="font-mono text-[11px] text-[var(--text-secondary)]">
            goo.gl/maps
          </span>
          , and{" "}
          <span className="font-mono text-[11px] text-[var(--text-secondary)]">
            google.com/maps
          </span>
        </p>
      </form>

      {/* Screen-reader status updates */}
      <div className="sr-only" aria-live="polite">
        {isLoading
          ? "Resolving Google Maps link."
          : result
            ? `${statusUI?.label ?? "Processed"}: ${result.directUrl}`
            : errorState
              ? `Rejected: ${errorState.message}`
              : ""}
      </div>

      {/* Rejected / Error State */}
      {errorState && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-red-200 bg-red-50/75 p-3.5 text-red-950 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-100"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2.5">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
                strokeWidth={2}
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-100/80 px-2 py-0.5 text-[11px] font-semibold text-red-900 dark:border-red-800/60 dark:bg-red-900/50 dark:text-red-200">
                    <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                    Rejected
                  </span>
                  {errorState.code && (
                    <span className="font-mono text-[11px] text-red-800/80 dark:text-red-300/80">
                      {errorState.code}
                    </span>
                  )}
                </div>
                <p className="text-sm font-medium">{errorState.message}</p>
                {errorState.suggestion && (
                  <p className="text-xs text-red-900/85 dark:text-red-200/85">
                    {errorState.suggestion}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleReset}
              aria-label="Fix another link"
              title="Fix another link"
              className="inline-flex h-10 sm:h-9 shrink-0 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 sm:px-2.5 text-xs font-medium text-red-900 transition-[background-color,transform] duration-150 hover:bg-red-100 active:scale-[0.97] dark:border-red-800/70 dark:bg-red-950/60 dark:text-red-100 dark:hover:bg-red-900/60"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          </div>
        </div>
      )}

      {/* Result Strip — Top Inline Action Row + Clean URL */}
      {result && DestMeta && statusUI && (
        <div
          aria-label="Processed Google Maps link"
          className={`mt-3 rounded-xl border p-3 sm:p-3.5 ${statusUI.panelBorderClass}`}
        >
          {/* Same-line status + primary actions (zero scrolling) */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-semibold ${statusUI.badgeClass}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${statusUI.dotClass}`} />
                {statusUI.label}
              </span>

              <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs font-medium text-[var(--text-secondary)]">
                <DestIcon
                  className="h-3.5 w-3.5 text-[var(--accent)]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                {DestMeta.label}
              </span>
            </div>

            <div className="flex w-full items-center gap-1.5 sm:w-auto">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-xs font-semibold text-white transition-[background-color,transform] duration-150 ease-[var(--ease-out-snappy)] hover:bg-[var(--accent-hover)] active:scale-[0.96] sm:h-9 sm:flex-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <span className="relative h-3.5 w-3.5">
                  <Copy
                    className={`absolute inset-0 h-3.5 w-3.5 transition-[opacity,transform,filter] duration-200 ease-[var(--ease-crossfade)] ${
                      copied
                        ? "scale-50 opacity-0 blur-[2px]"
                        : "scale-100 opacity-100 blur-0"
                    }`}
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <Check
                    className={`absolute inset-0 h-3.5 w-3.5 transition-[opacity,transform,filter] duration-200 ease-[var(--ease-crossfade)] ${
                      copied
                        ? "scale-100 opacity-100 blur-0"
                        : "scale-50 opacity-0 blur-[2px]"
                    }`}
                    strokeWidth={2.25}
                    aria-hidden="true"
                  />
                </span>
                <span>{copied ? "Copied" : "Copy Fixed Link"}</span>
              </button>

              <a
                href={result.directUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Open in Google Maps"
                className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] transition-[background-color,transform] duration-150 ease-[var(--ease-out-snappy)] hover:bg-[var(--bg-subtle)] active:scale-[0.96] sm:h-9 sm:flex-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <span>Open in Maps</span>
                <ExternalLink
                  className="h-3.5 w-3.5 text-[var(--text-muted)]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </a>

              <button
                type="button"
                onClick={handleReset}
                aria-label="Fix another link"
                title="Fix another link"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-[background-color,color,transform] duration-150 ease-[var(--ease-out-snappy)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] active:scale-[0.96] sm:h-9 sm:w-9 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Clean Direct URL */}
          <div className="mt-2.5 max-h-24 overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 font-mono text-xs break-all text-[var(--text-primary)] select-all">
            {result.directUrl}
          </div>

          {/* Compact single-line extracted facts + verification note */}
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--text-secondary)]">
            {result.extracted.placeName && (
              <span className="truncate max-w-full">
                <strong className="font-medium text-[var(--text-primary)]">Place:</strong>{" "}
                {result.extracted.placeName}
              </span>
            )}
            {result.extracted.coordinates && (
              <span className="font-mono tabular-nums">
                {result.extracted.coordinates.lat.toFixed(5)},{" "}
                {result.extracted.coordinates.lng.toFixed(5)}
              </span>
            )}
            {result.extracted.placeIds && result.extracted.placeIds.length > 1 ? (
              <span className="font-mono tabular-nums">
                Shortlist: {result.extracted.placeIds.length} Place IDs
              </span>
            ) : (
              result.extracted.placeId && (
                <span className="font-mono">ID: {result.extracted.placeId}</span>
              )
            )}
            {result.extracted.directions?.destination && (
              <span>
                {result.extracted.directions.origin
                  ? `${result.extracted.directions.origin} → `
                  : ""}
                {result.extracted.directions.destination}
              </span>
            )}
            {result.extracted.strippedTrackingParams.length > 0 && (
              <span className="text-[var(--text-muted)]">
                Cleaned {result.extracted.strippedTrackingParams.length} tracking{" "}
                {result.extracted.strippedTrackingParams.length === 1
                  ? "param"
                  : "params"}
              </span>
            )}
          </div>

          <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-muted)]">
            {result.placeVerificationNote}
          </p>
        </div>
      )}
    </div>
  );
}
