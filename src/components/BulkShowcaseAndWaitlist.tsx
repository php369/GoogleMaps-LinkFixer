"use client";

import { useId, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  FileSpreadsheet,
  Loader2,
  Sparkles,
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
    input: "maps.app.goo.gl/3mQv9...",
    googleUrl: "google.com/maps/dir/?api=1&destination=Portland,+OR",
    appleUrl: "maps.apple.com/directions?destination=Portland,+OR",
    coords: "—",
    plusCode: "—",
    status: "Directions",
  },
  {
    input: "goo.gl/maps/XyZ98...",
    googleUrl: "google.com/maps?q=27.1751448,78.0421422",
    appleUrl: "maps.apple.com/place?coordinate=27.1751448,78.0421422",
    coords: "27.1751448, 78.0421422",
    plusCode: "7JVV52GR+3V2",
    status: "Verified",
  },
];

const API_CURL_EXAMPLE = `curl -X POST https://api.mapfix.example/v1/batch \\
  -H "Authorization: Bearer mf_live_..." \\
  -H "Content-Type: application/json" \\
  -d '{
    "urls": [
      "https://maps.app.goo.gl/8xK2p...",
      "https://goo.gl/maps/XyZ98..."
    ]
  }'`;

const API_JSON_RESPONSE = `{
  "jobId": "batch_01j9x7m2k",
  "status": "completed",
  "results": [
    {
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
  badge?: string;
  summary: string;
  workflowHint: WaitlistWorkflow;
  volumeHint: WaitlistVolume;
  bullets: string[];
}> = [
  {
    id: "credit_pack_9",
    name: "Credit Pack",
    price: "$9",
    cadence: "one-time",
    badge: "No subscription",
    summary: "Built for one-off CSV or spreadsheet cleanups.",
    workflowHint: "csv",
    volumeHint: "one_off_under_1k",
    bullets: [
      "1,000 link conversions (credits never expire)",
      "CSV & Excel upload and clean column export",
      "Direct Google Maps, Apple Maps, coordinates & Plus Codes",
    ],
  },
  {
    id: "pro_19_monthly",
    name: "Pro",
    price: "$19",
    cadence: "/ month",
    badge: "Most versatile",
    summary: "For teams, travel planners, real estate, and indie apps.",
    workflowHint: "both",
    volumeHint: "monthly_1k_5k",
    bullets: [
      "5,000 link conversions / month",
      "Bulk CSV/Excel + REST API key access",
      "Async batch queue with retry backoff & caching",
    ],
  },
  {
    id: "business_49_monthly",
    name: "Business",
    price: "$49",
    cadence: "/ month",
    summary: "For logistics, CRM pipelines, and directory automation.",
    workflowHint: "api",
    volumeHint: "monthly_5k_25k",
    bullets: [
      "25,000 link conversions / month",
      "Higher batch throughput & webhook callbacks",
      "Priority queue & dedicated support",
    ],
  },
];

export function BulkShowcaseAndWaitlist() {
  const emailId = useId();
  const useCaseId = useId();
  const formRef = useRef<HTMLDivElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);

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
    setTimeout(() => emailInputRef.current?.focus(), 350);
  };

  const handleCopyCurl = async () => {
    try {
      await navigator.clipboard.writeText(API_CURL_EXAMPLE);
      setCopiedCurl(true);
      setTimeout(() => setCopiedCurl(false), 2000);
    } catch {
      // Clipboard blocked; ignore silently
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setErrorMessage("Please enter a valid email address.");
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
          data.error?.message || "Could not submit your request. Please try again."
        );
        return;
      }

      setSuccessMessage(
        data.message ||
          "You're on the Early Access list. We'll email you when Bulk CSV & API opens."
      );
      setEmail("");
      setUseCase("");
    } catch {
      setErrorMessage("Network error. Please check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-14">
      {/* Interactive Preview: Bulk CSV vs JSON API */}
      <section aria-label="Bulk CSV and JSON API preview" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
              One pipeline, two ways to run it
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Every resolved row includes clean destination columns with honest
              verification status.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Output format preview"
            className="inline-flex self-start rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={previewTab === "csv"}
              onClick={() => setPreviewTab("csv")}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                previewTab === "csv"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bulk CSV / Excel</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={previewTab === "api"}
              onClick={() => setPreviewTab("api")}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                previewTab === "api"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>JSON REST API</span>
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
                Sample output · 6 structured columns
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 text-[11px] font-semibold text-[var(--text-secondary)]">
                    <th className="px-3.5 py-2.5">Input URL</th>
                    <th className="px-3.5 py-2.5">Direct Google Maps</th>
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
                  POST /v1/batch
                </span>
                <button
                  type="button"
                  onClick={handleCopyCurl}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  {copiedCurl ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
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

      {/* Early Access Waitlist Form */}
      <section
        id="waitlist"
        ref={formRef}
        aria-label="Early Access waitlist"
        className="surface-elevated rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-7"
      >
        <div className="mb-6 space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent)]">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span>Early Access · No payment today</span>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            Join the Bulk CSV &amp; API waitlist
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Tell us what you need so we prioritize the right limits and output
            columns. Early access signups receive founding test credits at launch.
          </p>
        </div>

        <div className="sr-only" aria-live="polite">
          {isSubmitting
            ? "Submitting your Early Access request."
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
                <p className="text-sm font-semibold">Request received</p>
                <p className="text-xs leading-relaxed opacity-90">
                  {successMessage}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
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

            {/* Email */}
            <div className="space-y-1.5">
              <label
                htmlFor={emailId}
                className="block text-xs font-semibold text-[var(--text-primary)]"
              >
                Email address <span className="text-red-600">*</span>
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
                className="h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-base sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
              />
            </div>

            {/* Workflow */}
            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold text-[var(--text-primary)]">
                What do you need most?
              </legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {(
                  [
                    { value: "csv", label: "Bulk CSV / Excel" },
                    { value: "api", label: "JSON REST API" },
                    { value: "both", label: "Both CSV & API" },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={workflow === option.value}
                    onClick={() => setWorkflow(option.value)}
                    className={`flex min-h-11 items-center justify-center rounded-xl border px-3 text-xs font-semibold transition-colors ${
                      workflow === option.value
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </fieldset>

            {/* Volume */}
            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold text-[var(--text-primary)]">
                Estimated link volume
              </legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    { value: "one_off_under_1k", label: "One-off (< 1,000)" },
                    { value: "monthly_1k_5k", label: "1k – 5k / mo" },
                    { value: "monthly_5k_25k", label: "5k – 25k / mo" },
                    { value: "monthly_25k_plus", label: "25,000+ / mo" },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={volume === option.value}
                    onClick={() => setVolume(option.value)}
                    className={`flex min-h-11 items-center justify-center rounded-xl border px-2.5 text-center text-xs font-medium transition-colors ${
                      volume === option.value
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--accent)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </fieldset>

            {/* Preferred pricing model */}
            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold text-[var(--text-primary)]">
                Preferred pricing model
              </legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(
                  [
                    {
                      value: "credit_pack_9",
                      label: "$9 one-time credit pack (1,000 links)",
                    },
                    {
                      value: "pro_19_monthly",
                      label: "$19/mo Pro (5,000 links/mo)",
                    },
                    {
                      value: "business_49_monthly",
                      label: "$49/mo Business (25,000 links/mo)",
                    },
                    {
                      value: "testing_only",
                      label: "Just exploring / testing",
                    },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={pricingPreference === option.value}
                    onClick={() => setPricingPreference(option.value)}
                    className={`flex min-h-11 items-center justify-start rounded-xl border px-3 text-left text-xs font-medium transition-colors ${
                      pricingPreference === option.value
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--accent)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </fieldset>

            {/* Optional Use Case */}
            <div className="space-y-1.5">
              <label
                htmlFor={useCaseId}
                className="block text-xs font-semibold text-[var(--text-primary)]"
              >
                Use case{" "}
                <span className="font-normal text-[var(--text-muted)]">
                  (optional)
                </span>
              </label>
              <input
                id={useCaseId}
                name="useCase"
                type="text"
                maxLength={300}
                value={useCase}
                onChange={(e) => setUseCase(e.target.value)}
                placeholder="e.g., Delivery routing, real estate sheet, CRM enrichment, travel directory..."
                className="h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-base sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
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
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-6 text-sm font-semibold text-white transition-[background-color,transform] duration-150 ease-[var(--ease-out-snappy)] hover:bg-[var(--accent-hover)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Joining waitlist</span>
                  </>
                ) : (
                  <>
                    <span>Request Early Access</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>

              <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                Used only to notify you about Bulk &amp; API launch. No spam or
                third-party sharing.
              </p>
            </div>
          </form>
        )}
      </section>

      {/* Planned Pricing Preview (Non-Binding Estimate) */}
      <section aria-label="Planned pricing preview" className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
            Planned pricing (Early Access estimate)
          </h2>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            The single-link web fixer remains{" "}
            <strong className="font-semibold text-[var(--text-primary)]">
              free and open-source forever
            </strong>
            . Paid tiers below are planned only for hosted bulk CSV processing
            and API keys—no payment is collected today.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {PLANNED_TIERS.map((tier) => (
            <div
              key={tier.id}
              className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {tier.name}
                  </h3>
                  {tier.badge && (
                    <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                      {tier.badge}
                    </span>
                  )}
                </div>

                <div className="flex items-baseline gap-1">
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
                className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                Select &amp; join waitlist
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
