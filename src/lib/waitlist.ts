export const WAITLIST_WORKFLOWS = ["csv", "api", "both"] as const;
export type WaitlistWorkflow = (typeof WAITLIST_WORKFLOWS)[number];

export const WAITLIST_VOLUMES = [
  "one_off_under_1k",
  "monthly_1k_5k",
  "monthly_5k_25k",
  "monthly_25k_plus",
] as const;
export type WaitlistVolume = (typeof WAITLIST_VOLUMES)[number];

export const WAITLIST_PRICING_PREFS = [
  "credit_pack_9",
  "pro_19_monthly",
  "business_49_monthly",
  "testing_only",
] as const;
export type WaitlistPricingPref = (typeof WAITLIST_PRICING_PREFS)[number];

export interface WaitlistSubmission {
  email: string;
  workflow: WaitlistWorkflow;
  volume: WaitlistVolume;
  pricingPreference: WaitlistPricingPref;
  useCase?: string;
  source?: string;
}

export const MAX_WAITLIST_BODY_BYTES = 2048;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type WaitlistValidationResult =
  | { ok: true; data: WaitlistSubmission; isHoneypot: boolean }
  | { ok: false; message: string };

function isInList<T extends string>(
  value: unknown,
  allowed: readonly T[]
): value is T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value);
}

export function validateWaitlistPayload(
  raw: unknown
): WaitlistValidationResult {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, message: "Request body must be a JSON object." };
  }

  const body = raw as Record<string, unknown>;

  // Silent honeypot check for automated form bots
  const honeypot =
    typeof body.companyWebsite === "string" ? body.companyWebsite.trim() : "";
  if (honeypot.length > 0) {
    return {
      ok: true,
      isHoneypot: true,
      data: {
        email: "bot@invalid.local",
        workflow: "csv",
        volume: "one_off_under_1k",
        pricingPreference: "testing_only",
      },
    };
  }

  const rawEmail = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!rawEmail || rawEmail.length > 254 || !EMAIL_REGEX.test(rawEmail)) {
    return { ok: false, message: "Please enter a valid email address." };
  }

  if (!isInList(body.workflow, WAITLIST_WORKFLOWS)) {
    return {
      ok: false,
      message: "Select whether you need Bulk CSV, JSON API, or both.",
    };
  }

  if (!isInList(body.volume, WAITLIST_VOLUMES)) {
    return {
      ok: false,
      message: "Select your estimated link volume.",
    };
  }

  const pricingPreference: WaitlistPricingPref = isInList(
    body.pricingPreference,
    WAITLIST_PRICING_PREFS
  )
    ? body.pricingPreference
    : "testing_only";

  const rawUseCase =
    typeof body.useCase === "string"
      ? body.useCase.replace(/\s+/g, " ").trim().slice(0, 300)
      : undefined;

  const rawSource =
    typeof body.source === "string"
      ? body.source.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40)
      : undefined;

  return {
    ok: true,
    isHoneypot: false,
    data: {
      email: rawEmail,
      workflow: body.workflow,
      volume: body.volume,
      pricingPreference,
      ...(rawUseCase ? { useCase: rawUseCase } : {}),
      ...(rawSource ? { source: rawSource } : {}),
    },
  };
}

export const WORKFLOW_LABELS: Record<WaitlistWorkflow, string> = {
  csv: "Bulk CSV / Excel",
  api: "JSON REST API",
  both: "Both CSV & API",
};

export const VOLUME_LABELS: Record<WaitlistVolume, string> = {
  one_off_under_1k: "One-off (< 1,000 links)",
  monthly_1k_5k: "1,000 – 5,000 / month",
  monthly_5k_25k: "5,000 – 25,000 / month",
  monthly_25k_plus: "25,000+ / month",
};

export const PRICING_LABELS: Record<WaitlistPricingPref, string> = {
  credit_pack_9: "$9 one-time credit pack (1,000 links)",
  pro_19_monthly: "$19/mo Pro (5,000 links/mo)",
  business_49_monthly: "$49/mo Business (25,000 links/mo)",
  testing_only: "Just exploring / testing",
};
