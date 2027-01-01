"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  ClipboardPaste,
  Compass,
  Copy,
  ExternalLink,
  Grid2x2,
  Loader2,
  MapPin,
  Navigation,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import type {
  AppleMapsGenerationResult,
  DestinationType,
  DestinationVerificationStatus,
  ExtractedDestination,
  PlusCodeResult,
  ResolutionKind,
  SourceMapProvider,
} from "@/lib/maps/types";

interface ApiSuccessResponse {
  success: true;
  sourceProvider?: SourceMapProvider;
  classification: string;
  resolutionKind?: ResolutionKind;
  originalUrl: string;
  resolvedUrl: string;
  directUrl: string;
  destinationType: DestinationType;
  verificationStatus: DestinationVerificationStatus;
  placeVerificationNote: string;
  extracted: ExtractedDestination;
  appleMaps: AppleMapsGenerationResult;
  plusCode: PlusCodeResult;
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
type CopyTarget = "google" | "apple" | "coords" | "pluscode";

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
        res.sourceProvider === "apple"
          ? "Converted · Unverified"
          : res.resolutionKind === "resolved"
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
    label:
      res.sourceProvider === "apple"
        ? "Converted to Google Maps"
        : res.resolutionKind === "resolved"
          ? "Resolved"
          : "Verified Structure",
    badgeClass:
      "bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800/60",
    dotClass: "bg-emerald-500",
    panelBorderClass:
      "border-emerald-200/90 bg-emerald-50/40 dark:border-emerald-800/50 dark:bg-emerald-950/15",
  };
}

interface CopyActionButtonProps {
  copied: boolean;
  label: string;
  copiedLabel?: string;
  variant?: "primary" | "secondary";
  className?: string;
  onClick: () => void;
}

function CopyActionButton({
  copied,
  label,
  copiedLabel = "Copied",
  variant = "secondary",
  className = "",
  onClick,
}: CopyActionButtonProps) {
  const baseClass =
    variant === "primary"
      ? "bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]"
      : "border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-[background-color,transform] duration-150 ease-[var(--ease-out-snappy)] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${baseClass} ${className}`}
    >
      <span className="relative h-3.5 w-3.5 shrink-0">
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
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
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
  const [copiedTarget, setCopiedTarget] = useState<CopyTarget | null>(null);

  const submitUrl = async (rawUrl: string) => {
    if (isLoading) return;

    const trimmed = rawUrl.trim();
    if (!trimmed) {
      setResult(null);
      setErrorState({
        code: "INVALID_URL",
        message: "Paste a Google Maps or Apple Maps link first.",
        suggestion:
          "Example: https://maps.app.goo.gl/... or https://maps.apple.com/...",
      });
      inputRef.current?.focus();
      return;
    }

    setIsLoading(true);
    setErrorState(null);
    setResult(null);
    setCopiedTarget(null);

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

  const copyText = async (target: CopyTarget, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = value;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.top = "0";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopiedTarget(target);
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = setTimeout(() => setCopiedTarget(null), 2200);
  };

  const handleReset = () => {
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    setUrlInput("");
    setResult(null);
    setErrorState(null);
    setCopiedTarget(null);
    inputRef.current?.focus();
  };

  const DestMeta = result ? DESTINATION_LABELS[result.destinationType] : null;
  const DestIcon = DestMeta?.icon ?? MapPin;
  const statusUI = result ? getStatusPresentation(result) : null;
  const isAppleSource = result?.sourceProvider === "apple";
  const destCoords = result?.extracted.coordinates;
  const combinedCoords = destCoords
    ? `${destCoords.latText}, ${destCoords.lngText}`
    : null;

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
          Google Maps or Apple Maps URL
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
              placeholder="Paste a Google Maps or Apple Maps link..."
              className="h-12 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] pr-12 pl-3.5 font-mono text-base sm:text-sm text-[var(--text-primary)] placeholder:font-sans placeholder:text-[var(--text-muted)] transition-[border-color,box-shadow] duration-150 focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
            />
            {urlInput.length > 0 && !isLoading ? (
              <button
                type="button"
                onClick={handleReset}
                aria-label="Clear link"
                title="Clear link"
                className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-muted)] transition-[background-color,color,transform] duration-150 ease-[var(--ease-out-snappy)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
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
                  className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-muted)] transition-[background-color,color,transform] duration-150 ease-[var(--ease-out-snappy)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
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
                <span>Working</span>
              </>
            ) : (
              <>
                <span>Fix or Convert</span>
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
          ,{" "}
          <span className="font-mono text-[11px] text-[var(--text-secondary)]">
            google.com/maps
          </span>
          , and{" "}
          <span className="font-mono text-[11px] text-[var(--text-secondary)]">
            maps.apple.com
          </span>
        </p>
      </form>

      {/* Screen-reader status updates */}
      <div className="sr-only" aria-live="polite">
        {isLoading
          ? "Processing maps link."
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

      {/* Result Container */}
      {result && DestMeta && statusUI && (
        <div
          aria-label="Processed maps link"
          className="mt-3 space-y-2.5"
        >
          {/* 1. Google Maps Primary Output */}
          <section
            aria-label={isAppleSource ? "Converted Google Maps link" : "Google Maps link"}
            className={`rounded-xl border p-3 sm:p-3.5 ${statusUI.panelBorderClass}`}
          >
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
                <CopyActionButton
                  copied={copiedTarget === "google"}
                  label={isAppleSource ? "Copy Google Link" : "Copy Fixed Link"}
                  variant="primary"
                  className="h-11 flex-1 sm:h-9 sm:flex-none"
                  onClick={() => copyText("google", result.directUrl)}
                />

                <a
                  href={result.directUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open in Google Maps"
                  className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] transition-[background-color,transform] duration-150 ease-[var(--ease-out-snappy)] hover:bg-[var(--bg-subtle)] active:scale-[0.96] sm:h-9 sm:flex-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                >
                  <span>{isAppleSource ? "Open in Google Maps" : "Open in Maps"}</span>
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

            <div className="mt-2.5 max-h-24 overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 font-mono text-xs break-all text-[var(--text-primary)] select-all">
              {result.directUrl}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--text-secondary)]">
              {result.extracted.placeName && (
                <span className="max-w-full truncate">
                  <strong className="font-medium text-[var(--text-primary)]">Place:</strong>{" "}
                  {result.extracted.placeName}
                </span>
              )}
              {result.extracted.address && (
                <span className="max-w-full truncate">
                  <strong className="font-medium text-[var(--text-primary)]">Address:</strong>{" "}
                  {result.extracted.address}
                </span>
              )}
              {result.extracted.placeIds && result.extracted.placeIds.length > 1 ? (
                <span className="font-mono tabular-nums">
                  Shortlist: {result.extracted.placeIds.length} Place IDs
                </span>
              ) : (
                result.extracted.placeId && (
                  <span className="max-w-full break-all font-mono">
                    ID: {result.extracted.placeId}
                  </span>
                )
              )}
              {result.extracted.directions?.destination && (
                <span className="max-w-full break-words">
                  {result.extracted.directions.origin
                    ? `${result.extracted.directions.origin} → `
                    : ""}
                  {result.extracted.directions.destination}
                </span>
              )}
              {result.extracted.strippedTrackingParams.length > 0 && (
                <span className="text-[var(--text-muted)]">
                  Removed {result.extracted.strippedTrackingParams.length}{" "}
                  tracking/sharing{" "}
                  {result.extracted.strippedTrackingParams.length === 1
                    ? "param"
                    : "params"}
                </span>
              )}
            </div>

            <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-muted)]">
              {result.placeVerificationNote}
            </p>
          </section>

          {/* 2. Apple Maps Alternative or Preserved Source */}
          {result.appleMaps.supported ? (
            <section
              aria-label={
                isAppleSource ? "Original Apple Maps link" : "Apple Maps alternative"
              }
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 sm:p-3.5"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <Compass
                      className="h-3.5 w-3.5 text-[var(--text-secondary)]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    {isAppleSource
                      ? "Original Apple Maps link"
                      : "Apple Maps alternative"}
                  </span>
                  <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
                    {result.appleMaps.kind}
                  </span>
                </div>

                <div className="flex w-full items-center gap-1.5 sm:w-auto">
                  <CopyActionButton
                    copied={copiedTarget === "apple"}
                    label="Copy Apple Link"
                    className="h-10 flex-1 sm:h-8 sm:flex-none"
                    onClick={() => {
                      if (result.appleMaps.supported) {
                        void copyText("apple", result.appleMaps.url);
                      }
                    }}
                  />
                  <a
                    href={result.appleMaps.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] transition-[background-color,transform] duration-150 ease-[var(--ease-out-snappy)] hover:bg-[var(--bg-subtle)] active:scale-[0.96] sm:h-8 sm:flex-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                  >
                    <span>Open in Apple Maps</span>
                    <ExternalLink
                      className="h-3.5 w-3.5 text-[var(--text-muted)]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </a>
                </div>
              </div>

              <div className="mt-2 max-h-20 overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-xs break-all text-[var(--text-secondary)] select-all">
                {result.appleMaps.url}
              </div>

              <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-muted)]">
                {result.appleMaps.note}
              </p>
            </section>
          ) : (
            <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
              <strong className="font-medium text-[var(--text-secondary)]">
                Apple Maps unavailable:
              </strong>{" "}
              {result.appleMaps.reason}
            </p>
          )}

          {/* 3 & 4. Verified Destination Coordinates & Plus Code */}
          {destCoords && combinedCoords ? (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <section
                aria-label="Geographic coordinates"
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 sm:p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <MapPin
                      className="h-3.5 w-3.5 text-[var(--accent)]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    Coordinates
                  </span>
                  <CopyActionButton
                    copied={copiedTarget === "coords"}
                    label="Copy Coordinates"
                    className="h-11 sm:h-8"
                    onClick={() => copyText("coords", combinedCoords)}
                  />
                </div>

                <dl className="mt-2 grid grid-cols-2 gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <dt className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                      Latitude
                    </dt>
                    <dd className="mt-0.5 break-all font-mono font-medium tabular-nums text-[var(--text-primary)]">
                      {destCoords.latText}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                      Longitude
                    </dt>
                    <dd className="mt-0.5 break-all font-mono font-medium tabular-nums text-[var(--text-primary)]">
                      {destCoords.lngText}
                    </dd>
                  </div>
                </dl>

                <p className="mt-1.5 break-all font-mono text-[11px] tabular-nums text-[var(--text-secondary)] select-all">
                  {combinedCoords}
                </p>
              </section>

              {result.plusCode.supported && (
                <section
                  aria-label="Open Location Code Plus Code"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 sm:p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      title="Open Location Code (Plus Code): a global grid-based location identifier representing an area."
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]"
                    >
                      <Grid2x2
                        className="h-3.5 w-3.5 text-[var(--accent)]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      Plus Code
                    </span>
                    <CopyActionButton
                      copied={copiedTarget === "pluscode"}
                      label="Copy Plus Code"
                      className="h-11 sm:h-8"
                      onClick={() => {
                        if (result.plusCode.supported) {
                          void copyText("pluscode", result.plusCode.code);
                        }
                      }}
                    />
                  </div>

                  <div className="mt-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-sm font-semibold tracking-wider text-[var(--text-primary)] select-all">
                    {result.plusCode.code}
                  </div>

                  <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-muted)]">
                    {result.plusCode.note}
                  </p>
                </section>
              )}
            </div>
          ) : (
            result.extracted.viewportCoordinates && (
              <p className="px-1 text-[11px] text-[var(--text-muted)]">
                Viewport camera center (
                <span className="font-mono tabular-nums">
                  {result.extracted.viewportCoordinates.latText},{" "}
                  {result.extracted.viewportCoordinates.lngText}
                </span>
                ) is not a verified destination pin, so destination coordinates
                and Plus Code are withheld.
              </p>
            )
          )}

          {/* Quiet Bulk / API link shown after a resolved result */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2.5 px-1 text-xs text-[var(--text-muted)]">
            <span>Have a spreadsheet of links?</span>
            <Link
              href="/bulk?from=result"
              className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--accent)]"
            >
              <span>Bulk CSV &amp; API</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
