"use client";

import { useId, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Code2,
  Copy,
  FileSpreadsheet,
  Loader2,
} from "lucide-react";
import type {
  WaitlistPricingPref,
  WaitlistVolume,
  WaitlistWorkflow,
} from "@/lib/waitlist";

const CSV_SAMPLE_ROWS = [
  {
    input: "maps.app.goo.gl/8xK2p...",
    googleUrl: "google.com/maps/place/Golden+Gate+Bridge/...",
    appleUrl: "maps.apple.com/place?coordinate=37.8199,-122.4783&...",
    coords: "37.8199286, -122.4782551",
    plusCode: "849VRG9C+XM9",
    status: "Verified",
  },
  {
    input: "maps.apple.com/?ll=37.3346,-122.0091&q=Apple+Park",
    googleUrl: "google.com/maps/search/?api=1&query=37.3346,-122.0091",
    appleUrl: "maps.apple.com/?ll=37.3346,-122.0091&q=Apple+Park",
    coords: "37.3346, -122.0091",
    plusCode: "849V8XMR+R9",
    status: "Converted",
  },
  {
    input: "maps.app.goo.gl/3mQv9...",
    googleUrl: "google.com/maps/dir/?api=1&destination=Portland,+OR",
    appleUrl: "maps.apple.com/directions?destination=Portland,+OR",
    coords: "—",
    plusCode: "—",
    status: "Directions",
  },
];

const API_CURL_EXAMPLE = `curl -X POST https://google-maps-link-fixer.vercel.app/api/v1/batch \\
  -H "Authorization: Bearer mf_live_..." \\
  -H "Content-Type: application/json" \\
  -d '{
    "urls": [
      "https://maps.app.goo.gl/8xK2p...",
      "https://maps.apple.com/?ll=37.3346,-122.0091&q=Apple+Park"
    ]
  }'`;

const API_JSON_RESPONSE = `{
  "jobId": "batch_01j9x7m2k",
  "status": "completed",
  "results": [
    {
      "sourceProvider": "google",
      "inputUrl": "https://maps.app.goo.gl/8xK2p...",
      "directUrl": "https://www.google.com/maps/place/Golden+Gate+Bridge/...",
      "appleMapsUrl": "https://maps.apple.com/place?coordinate=37.8199286%2C-122.4782551&name=Golden%20Gate%20Bridge",
      "coordinates": { "lat": 37.8199286, "lng": -122.4782551 },
      "plusCode": "849VRG9C+XM9",
      "destinationType": "place",
      "verificationStatus": "verified"
    }
  ]
}`;

const PLANNED_TIERS: Array<{
  id: WaitlistPricingPref;
  name: string;
  price: string;
  cadence: string;
  summary: string;
  workflowHint: WaitlistWorkflow;
  volumeHint: WaitlistVolume;
  ctaLabel: string;
  bullets: string[];
}> = [
  {
    id: "credit_pack_9",
    name: "Credit Pack",
    price: "$9",
    cadence: "one-time",
    summary: "For one-off spreadsheet cleanups with no recurring bill.",
    workflowHint: "csv",
    volumeHint: "one_off_under_1k",
    ctaLabel: "Choose Credit Pack",
    bullets: [
      "1,000 link conversions (credits do not expire)",
      "CSV and Excel upload with structured export",
      "Google Maps, Apple Maps, coordinates, and Plus Codes",
    ],
  },
  {
    id: "pro_19_monthly",
    name: "Pro",
    price: "$19",
    cadence: "/ month",
    summary: "For small teams, listings, travel tools, and internal scripts.",
    workflowHint: "both",
    volumeHint: "monthly_1k_5k",
    ctaLabel: "Choose Pro",
    bullets: [
      "5,000 link conversions per month",
      "Bulk CSV/Excel plus REST API key",
      "Queued batch processing with retry backoff and caching",
    ],
  },
  {
    id: "business_49_monthly",
    name: "Business",
    price: "$49",
    cadence: "/ month",
    summary: "For logistics, CRM syncs, and higher-volume directories.",
    workflowHint: "api",
    volumeHint: "monthly_5k_25k",
    ctaLabel: "Choose Business",
    bullets: [
      "25,000 link conversions per month",
      "Higher batch concurrency and webhook callbacks",
      "Priority processing queue",
    ],
  },
];

const VOLUME_OPTIONS: Array<{ value: WaitlistVolume; label: string }> = [
  { value: "one_off_under_1k", label: "One-off (under 1,000 links)" },
  { value: "monthly_1k_5k", label: "1,000 to 5,000 / month" },
  { value: "monthly_5k_25k", label: "5,000 to 25,000 / month" },
  { value: "monthly_25k_plus", label: "25,000+ / month" },
];

const PRICING_OPTIONS: Array<{ value: WaitlistPricingPref; label: string }> = [
  { value: "credit_pack_9", label: "$9 one-time credit pack (1,000 links)" },
  { value: "pro_19_monthly", label: "$19/mo Pro (5,000 links/mo)" },
  { value: "business_49_monthly", label: "$49/mo Business (25,000 links/mo)" },
  { value: "testing_only", label: "Just evaluating" },
];

export function BulkShowcaseAndWaitlist() {
  const emailId = useId();
  const volumeId = useId();
  const planId = useId();
  const useCaseId = useId();
  const formRef = useRef<HTMLDivElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [previewTab, setPreviewTab] = useState<"csv" | "api">("csv");
  const [copiedCurl, setCopiedCurl] = useState(false);

  const [email, setEmail] = useState("");
  const [workflow, setWorkflow] = useState<WaitlistWorkflow>("csv");
  const [volume, setVolume] = useState<WaitlistVolume>("one_off_under_1k");
  const [pricingPreference, setPricingPreference] =
    useState<WaitlistPricingPref>("credit_pack_9");
  const [useCase, setUseCase] = useState("");
  const [companyWebsite, setCompanyWebsite] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const selectPlanAndFocusForm = (tier: (typeof PLANNED_TIERS)[number]) => {
    setPricingPreference(tier.id);
    setWorkflow(tier.workflowHint);
    setVolume(tier.volumeHint);
    setSuccessMessage(null);
    setErrorMessage(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => emailInputRef.current?.focus(), 300);
  };

  const handleCopyCurl = async () => {
    try {
      await navigator.clipboard.writeText(API_CURL_EXAMPLE);
      setCopiedCurl(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedCurl(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setErrorMessage("Enter a valid email address.");
      emailInputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    let source = "direct";
    try {
      const params = new URLSearchParams(window.location.search);
      source = params.get("from") || params.get("utm_source") || "direct";
    } catch {
      source = "direct";
    }

    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: trimmedEmail,
          workflow,
          volume,
          pricingPreference,
          useCase: useCase.trim() || undefined,
          source,
          companyWebsite,
        }),
      });

      const data = (await response.json()) as {
        success: boolean;
        message?: string;
        error?: { message?: string };
      };

      if (!response.ok || !data.success) {
        setErrorMessage(
          data.error?.message || "Could not save your request. Try again."
        );
        return;
      }

      setSuccessMessage(
        data.message ||
          "You are on the waitlist. We will email you when Bulk CSV and API access opens."
      );
      setEmail("");
      setUseCase("");
    } catch {
      setErrorMessage("Network error. Check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-12">
      {/* Output Format Preview: Bulk CSV vs JSON API */}
      <section aria-label="Output format preview" className="space-y-3.5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-0.5">
            <h2 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
              Output format
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Preview the exported CSV columns or batch JSON response.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Preview format"
            className="inline-flex self-start rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={previewTab === "csv"}
              onClick={() => setPreviewTab("csv")}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-[background-color,color,transform] duration-150 ease-[var(--ease-out-snappy)] active:scale-[0.97] ${
                previewTab === "csv"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
              <span>CSV / Excel</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={previewTab === "api"}
              onClick={() => setPreviewTab("api")}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-[background-color,color,transform] duration-150 ease-[var(--ease-out-snappy)] active:scale-[0.97] ${
                previewTab === "api"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>JSON API</span>
            </button>
          </div>
        </div>

        {previewTab === "csv" ? (
          <div className="surface-elevated overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-xs">
              <span className="font-mono font-medium text-[var(--text-primary)]">
                locations_cleaned.csv
              </span>
              <span className="text-[var(--text-muted)]">
                Sample output (6 columns)
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 text-[11px] font-semibold text-[var(--text-secondary)]">
                    <th className="px-3.5 py-2.5">Input URL</th>
                    <th className="px-3.5 py-2.5">Google Maps</th>
                    <th className="px-3.5 py-2.5">Apple Maps</th>
                    <th className="px-3.5 py-2.5">Coordinates</th>
                    <th className="px-3.5 py-2.5">Plus Code</th>
                    <th className="px-3.5 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] font-mono text-[11px]">
                  {CSV_SAMPLE_ROWS.map((row) => (
                    <tr key={row.input} className="hover:bg-[var(--bg-canvas)]/60">
                      <td className="px-3.5 py-2.5 text-[var(--text-muted)]">
                        {row.input}
                      </td>
                      <td className="px-3.5 py-2.5 text-[var(--accent)]">
                        {row.googleUrl}
                      </td>
                      <td className="px-3.5 py-2.5 text-[var(--text-secondary)]">
                        {row.appleUrl}
                      </td>
                      <td className="px-3.5 py-2.5 tabular-nums text-[var(--text-primary)]">
                        {row.coords}
                      </td>
                      <td className="px-3.5 py-2.5 font-semibold text-[var(--text-primary)]">
                        {row.plusCode}
                      </td>
                      <td className="px-3.5 py-2.5 font-sans">
                        <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-200">
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            <div className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2 text-xs">
                <span className="font-mono font-medium text-[var(--text-primary)]">
                  POST /api/v1/batch
                </span>
                <button
                  type="button"
                  onClick={handleCopyCurl}
                  className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px] font-medium text-[var(--text-secondary)] transition-[background-color,color,transform] duration-150 ease-[var(--ease-out-snappy)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] active:scale-[0.96]"
                >
                  <span className="relative h-3 w-3 shrink-0">
                    <Copy
                      className={`absolute inset-0 h-3 w-3 transition-[opacity,transform,filter] duration-200 ease-[var(--ease-crossfade)] ${
                        copiedCurl
                          ? "scale-50 opacity-0 blur-[2px]"
                          : "scale-100 opacity-100 blur-0"
                      }`}
                      aria-hidden="true"
                    />
                    <Check
                      className={`absolute inset-0 h-3 w-3 text-emerald-600 transition-[opacity,transform,filter] duration-200 ease-[var(--ease-crossfade)] ${
                        copiedCurl
                          ? "scale-100 opacity-100 blur-0"
                          : "scale-50 opacity-0 blur-[2px]"
                      }`}
                      aria-hidden="true"
                    />
                  </span>
                  <span>{copiedCurl ? "Copied" : "Copy"}</span>
                </button>
              </div>
              <pre className="flex-1 overflow-x-auto p-4 font-mono text-[11px] leading-relaxed text-[var(--text-primary)]">
                <code>{API_CURL_EXAMPLE}</code>
              </pre>
            </div>

            <div className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2 text-xs">
                <span className="font-mono font-medium text-[var(--text-primary)]">
                  200 OK · JSON
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Planned schema
                </span>
              </div>
              <pre className="flex-1 overflow-x-auto p-4 font-mono text-[11px] leading-relaxed text-[var(--text-secondary)]">
                <code>{API_JSON_RESPONSE}</code>
              </pre>
            </div>
          </div>
        )}
      </section>

      {/* Waitlist Form */}
      <section
        id="waitlist"
        ref={formRef}
        aria-label="Request bulk and API access"
        className="surface-elevated rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6"
      >
        <div className="mb-5 space-y-1">
          <h2 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
            Request access
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Bulk CSV uploads and API keys are opening in batches. Leave your
            email and typical volume to get notified when access opens.
          </p>
        </div>

        <div className="sr-only" aria-live="polite">
          {isSubmitting
            ? "Saving your waitlist request."
            : successMessage
              ? successMessage
              : errorMessage
                ? `Error: ${errorMessage}`
                : ""}
        </div>

        {successMessage ? (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-100"
          >
            <div className="flex items-start gap-2.5">
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="text-sm font-semibold">You are on the list</p>
                <p className="text-xs leading-relaxed opacity-90">
                  {successMessage}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {/* Hidden spam honeypot */}
            <div className="hidden" aria-hidden="true">
              <label htmlFor="companyWebsite">Company Website</label>
              <input
                id="companyWebsite"
                name="companyWebsite"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={companyWebsite}
                onChange={(e) => setCompanyWebsite(e.target.value)}
              />
            </div>

            {/* Row 1: Email + Format */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="space-y-1.5 sm:col-span-7">
                <label
                  htmlFor={emailId}
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Email
                </label>
                <input
                  ref={emailInputRef}
                  id={emailId}
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="you@company.com"
                  className="h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-base sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-[border-color,box-shadow] duration-150 focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
                />
              </div>

              <fieldset className="space-y-1.5 sm:col-span-5">
                <legend className="text-xs font-semibold text-[var(--text-primary)]">
                  Format
                </legend>
                <div className="grid h-11 grid-cols-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-1">
                  {(
                    [
                      { value: "csv", label: "CSV" },
                      { value: "api", label: "API" },
                      { value: "both", label: "Both" },
                    ] as const
                  ).map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={workflow === option.value}
                      onClick={() => setWorkflow(option.value)}
                      className={`rounded-lg text-xs font-semibold transition-[background-color,color,transform] duration-150 ease-[var(--ease-out-snappy)] active:scale-[0.97] ${
                        workflow === option.value
                          ? "bg-[var(--accent)] text-white"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>

            {/* Row 2: Volume + Plan Preference */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor={volumeId}
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Estimated volume
                </label>
                <div className="relative">
                  <select
                    id={volumeId}
                    name="volume"
                    value={volume}
                    onChange={(e) => setVolume(e.target.value as WaitlistVolume)}
                    className="h-11 w-full appearance-none rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] pr-9 pl-3.5 text-base sm:text-sm text-[var(--text-primary)] transition-[border-color,box-shadow] duration-150 focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
                  >
                    {VOLUME_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor={planId}
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  Preferred plan
                </label>
                <div className="relative">
                  <select
                    id={planId}
                    name="pricingPreference"
                    value={pricingPreference}
                    onChange={(e) =>
                      setPricingPreference(e.target.value as WaitlistPricingPref)
                    }
                    className="h-11 w-full appearance-none rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] pr-9 pl-3.5 text-base sm:text-sm text-[var(--text-primary)] transition-[border-color,box-shadow] duration-150 focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
                  >
                    {PRICING_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                </div>
              </div>
            </div>

            {/* Row 3: Optional Use Case */}
            <div className="space-y-1.5">
              <label
                htmlFor={useCaseId}
                className="block text-xs font-semibold text-[var(--text-primary)]"
              >
                What are you converting?{" "}
                <span className="font-normal text-[var(--text-muted)]">
                  Optional
                </span>
              </label>
              <input
                id={useCaseId}
                name="useCase"
                type="text"
                maxLength={300}
                value={useCase}
                onChange={(e) => setUseCase(e.target.value)}
                placeholder="Store locations for delivery routing, CRM cleanup, travel directory..."
                className="h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-base sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-[border-color,box-shadow] duration-150 focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
              />
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50/75 px-3.5 py-2.5 text-xs text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="submit"
                disabled={isSubmitting}
                aria-busy={isSubmitting}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-white transition-[background-color,transform] duration-150 ease-[var(--ease-out-snappy)] hover:bg-[var(--accent-hover)] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Saving</span>
                  </>
                ) : (
                  <>
                    <span>Join waitlist</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>

              <p className="text-xs text-[var(--text-muted)]">
                One email when access opens. No payment today.
              </p>
            </div>
          </form>
        )}
      </section>

      {/* Planned Pricing */}
      <section aria-label="Planned pricing" className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
            Planned pricing
          </h2>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            Single-link conversion stays free and MIT open-source. Paid plans
            will cover hosted batch queues and API keys once launched.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {PLANNED_TIERS.map((tier) => {
            const isSelected = pricingPreference === tier.id;
            return (
              <div
                key={tier.id}
                className={`flex flex-col justify-between rounded-2xl border bg-[var(--bg-surface)] p-5 transition-[border-color] duration-150 ${
                  isSelected
                    ? "border-[var(--accent)]"
                    : "border-[var(--border-subtle)]"
                }`}
              >
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {tier.name}
                  </h3>

                  <div className="flex items-baseline gap-1 tabular-nums">
                    <span className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
                      {tier.price}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">
                      {tier.cadence}
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {tier.summary}
                  </p>

                  <ul className="space-y-2 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-secondary)]">
                    {tier.bullets.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <Check
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => selectPlanAndFocusForm(tier)}
                  className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold text-[var(--text-primary)] transition-[background-color,border-color,color,transform] duration-150 ease-[var(--ease-out-snappy)] hover:border-[var(--accent)] hover:text-[var(--accent)] active:scale-[0.97]"
                >
                  {tier.ctaLabel}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
