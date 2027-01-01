import { NextRequest, NextResponse } from "next/server";
import { SlidingWindowRateLimiter } from "@/lib/maps";
import {
  MAX_WAITLIST_BODY_BYTES,
  PRICING_LABELS,
  validateWaitlistPayload,
  VOLUME_LABELS,
  WORKFLOW_LABELS,
  type WaitlistSubmission,
} from "@/lib/waitlist";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const waitlistRateLimiter = new SlidingWindowRateLimiter({
  maxRequests: 5,
  windowMs: 60_000,
});

function extractClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "anonymous";
}

function jsonNoStore(
  body: unknown,
  status: number,
  extraHeaders?: Record<string, string>
) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders,
    },
  });
}

function formatSummaryText(entry: WaitlistSubmission, submittedAt: string): string {
  const lines = [
    "New MapFix Bulk & API Early Access signup",
    `Email: ${entry.email}`,
    `Need: ${WORKFLOW_LABELS[entry.workflow]}`,
    `Volume: ${VOLUME_LABELS[entry.volume]}`,
    `Plan interest: ${PRICING_LABELS[entry.pricingPreference]}`,
    ...(entry.useCase ? [`Use case: ${entry.useCase}`] : []),
    ...(entry.source ? [`Source: ${entry.source}`] : []),
    `Submitted: ${submittedAt}`,
  ];
  return lines.join("\n");
}

async function deliverWaitlistNotification(
  entry: WaitlistSubmission,
  submittedAt: string
): Promise<"webhook" | "resend" | "log_only"> {
  const webhookRaw = process.env.WAITLIST_WEBHOOK_URL?.trim();
  if (webhookRaw) {
    let parsedWebhook: URL | null = null;
    try {
      const candidate = new URL(webhookRaw);
      if (candidate.protocol === "https:") {
        parsedWebhook = candidate;
      }
    } catch {
      parsedWebhook = null;
    }

    if (parsedWebhook) {
      const host = parsedWebhook.hostname.toLowerCase();
      const summary = formatSummaryText(entry, submittedAt);

      const isDiscordWebhook =
        host === "discord.com" ||
        host === "discordapp.com" ||
        host.endsWith(".discord.com") ||
        host.endsWith(".discordapp.com");

      const payload = isDiscordWebhook
        ? {
            content: summary,
            allowed_mentions: { parse: [] },
          }
        : host === "hooks.slack.com"
          ? { text: summary }
          : {
              event: "mapfix_waitlist_signup",
              ...entry,
              workflowLabel: WORKFLOW_LABELS[entry.workflow],
              volumeLabel: VOLUME_LABELS[entry.volume],
              pricingLabel: PRICING_LABELS[entry.pricingPreference],
              submittedAt,
            };

      const res = await fetch(parsedWebhook.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });

      if (res.ok) {
        return "webhook";
      }
    }
  }

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const notifyEmail = process.env.WAITLIST_NOTIFY_EMAIL?.trim();
  const fromEmail =
    process.env.WAITLIST_FROM_EMAIL?.trim() || "MapFix Waitlist <onboarding@resend.dev>";

  if (resendApiKey && notifyEmail) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [notifyEmail],
        subject: `[MapFix Early Access] ${WORKFLOW_LABELS[entry.workflow]} — ${entry.email}`,
        text: formatSummaryText(entry, submittedAt),
      }),
      signal: AbortSignal.timeout(5000),
    });

    if (res.ok) {
      return "resend";
    }
  }

  // Always emit a structured server log as a zero-dependency audit trail in Vercel Runtime Logs
  console.info(
    JSON.stringify({
      event: "mapfix_waitlist_signup",
      ...entry,
      submittedAt,
    })
  );
  return "log_only";
}

export async function POST(req: NextRequest) {
  try {
    const clientIp = extractClientIp(req);
    const rate = waitlistRateLimiter.check(clientIp);
    if (!rate.allowed) {
      return jsonNoStore(
        {
          success: false,
          error: {
            code: "RATE_LIMITED",
            message: "Too many submissions. Please wait a minute and try again.",
          },
        },
        429,
        {
          "Retry-After": String(rate.retryAfterSeconds),
          "X-RateLimit-Remaining": "0",
        }
      );
    }

    const contentType = req.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().includes("application/json")) {
      return jsonNoStore(
        {
          success: false,
          error: {
            code: "UNSUPPORTED_MEDIA_TYPE",
            message: "Request must use Content-Type: application/json.",
          },
        },
        415
      );
    }

    const contentLengthHeader = req.headers.get("content-length");
    if (contentLengthHeader) {
      const declaredBytes = Number(contentLengthHeader);
      if (Number.isFinite(declaredBytes) && declaredBytes > MAX_WAITLIST_BODY_BYTES) {
        return jsonNoStore(
          {
            success: false,
            error: {
              code: "PAYLOAD_TOO_LARGE",
              message: "Submission payload is too large.",
            },
          },
          413
        );
      }
    }

    const rawBody = await req.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_WAITLIST_BODY_BYTES) {
      return jsonNoStore(
        {
          success: false,
          error: {
            code: "PAYLOAD_TOO_LARGE",
            message: "Submission payload is too large.",
          },
        },
        413
      );
    }

    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(rawBody);
    } catch {
      return jsonNoStore(
        {
          success: false,
          error: {
            code: "INVALID_JSON",
            message: "Request body is not valid JSON.",
          },
        },
        400
      );
    }

    const validation = validateWaitlistPayload(parsedBody);
    if (!validation.ok) {
      return jsonNoStore(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: validation.message,
          },
        },
        400
      );
    }

    // Return a normal-looking success for honeypot hits without forwarding spam
    if (validation.isHoneypot) {
      return jsonNoStore(
        {
          success: true,
          message: "You're on the Early Access list.",
        },
        200
      );
    }

    const submittedAt = new Date().toISOString();
    try {
      await deliverWaitlistNotification(validation.data, submittedAt);
    } catch {
      // Fall back to structured log so no legitimate waitlist lead is silently dropped
      console.info(
        JSON.stringify({
          event: "mapfix_waitlist_signup_fallback",
          ...validation.data,
          submittedAt,
        })
      );
    }

    return jsonNoStore(
      {
        success: true,
        message:
          "You are on the waitlist. We will email you when Bulk CSV and API access opens.",
      },
      200,
      {
        "X-RateLimit-Remaining": String(rate.remaining),
      }
    );
  } catch {
    return jsonNoStore(
      {
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Something went wrong saving your request. Please try again.",
        },
      },
      500
    );
  }
}

export async function GET() {
  return jsonNoStore(
    {
      success: false,
      error: {
        code: "METHOD_NOT_ALLOWED",
        message: "Use POST /api/waitlist with a JSON body.",
      },
    },
    405,
    { Allow: "POST" }
  );
}
