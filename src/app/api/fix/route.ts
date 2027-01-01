import { NextRequest, NextResponse } from "next/server";
import {
  defaultApiRateLimiter,
  ERROR_MESSAGES,
  MAX_JSON_BODY_BYTES,
  resolveGoogleMapsLink,
} from "@/lib/maps";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

function jsonNoStore(body: unknown, status: number, extraHeaders?: Record<string, string>) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders,
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const clientIp = extractClientIp(req);
    const rate = defaultApiRateLimiter.check(clientIp);

    if (!rate.allowed) {
      const meta = ERROR_MESSAGES.RATE_LIMITED;
      return jsonNoStore(
        {
          success: false,
          classification: "INVALID_URL",
          error: {
            code: "RATE_LIMITED",
            message: meta.message,
            suggestion: meta.suggestion,
          },
        },
        meta.httpStatus,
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
          classification: "INVALID_URL",
          error: {
            code: "INVALID_URL",
            message: "Request must use Content-Type: application/json.",
            suggestion: 'Send a JSON body such as {"url": "https://maps.app.goo.gl/..."}.',
          },
        },
        415
      );
    }

    const contentLengthHeader = req.headers.get("content-length");
    if (contentLengthHeader) {
      const declaredBytes = Number(contentLengthHeader);
      if (Number.isFinite(declaredBytes) && declaredBytes > MAX_JSON_BODY_BYTES) {
        const meta = ERROR_MESSAGES.PAYLOAD_TOO_LARGE;
        return jsonNoStore(
          {
            success: false,
            classification: "MALFORMED_URL",
            error: {
              code: "PAYLOAD_TOO_LARGE",
              message: meta.message,
              suggestion: meta.suggestion,
            },
          },
          meta.httpStatus
        );
      }
    }

    const rawBody = await req.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_JSON_BODY_BYTES) {
      const meta = ERROR_MESSAGES.PAYLOAD_TOO_LARGE;
      return jsonNoStore(
        {
          success: false,
          classification: "MALFORMED_URL",
          error: {
            code: "PAYLOAD_TOO_LARGE",
            message: meta.message,
            suggestion: meta.suggestion,
          },
        },
        meta.httpStatus
      );
    }

    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(rawBody);
    } catch {
      return jsonNoStore(
        {
          success: false,
          classification: "MALFORMED_URL",
          error: {
            code: "INVALID_URL",
            message: "Request body is not valid JSON.",
            suggestion: 'Send a JSON object with a "url" field.',
          },
        },
        400
      );
    }

    if (
      typeof parsedBody !== "object" ||
      parsedBody === null ||
      Array.isArray(parsedBody)
    ) {
      return jsonNoStore(
        {
          success: false,
          classification: "INVALID_URL",
          error: {
            code: "INVALID_URL",
            message: "Request body must be a JSON object.",
            suggestion: 'Send a JSON object such as {"url": "https://maps.app.goo.gl/..."}.',
          },
        },
        400
      );
    }

    const submittedUrl = (parsedBody as Record<string, unknown>).url;
    const result = await resolveGoogleMapsLink(submittedUrl);

    if (result.success) {
      return jsonNoStore(
        {
          success: true,
          sourceProvider: result.sourceProvider,
          classification: result.classification,
          resolutionKind: result.resolutionKind,
          originalUrl: result.originalUrl,
          resolvedUrl: result.resolvedUrl,
          directUrl: result.directUrl,
          destinationType: result.destinationType,
          verificationStatus: result.verificationStatus,
          placeVerificationNote: result.placeVerificationNote,
          extracted: result.extracted,
          appleMaps: result.appleMaps,
          plusCode: result.plusCode,
          redirectCount: result.redirectCount,
        },
        200,
        {
          "X-RateLimit-Remaining": String(rate.remaining),
        }
      );
    }

    const errorMeta = ERROR_MESSAGES[result.error.code] ?? ERROR_MESSAGES.RESOLUTION_FAILED;
    return jsonNoStore(
      {
        success: false,
        classification: result.classification,
        error: result.error,
      },
      errorMeta.httpStatus,
      {
        "X-RateLimit-Remaining": String(rate.remaining),
      }
    );
  } catch {
    const meta = ERROR_MESSAGES.RESOLUTION_FAILED;
    return jsonNoStore(
      {
        success: false,
        classification: "UNRESOLVABLE_SHORT_LINK",
        error: {
          code: "RESOLUTION_FAILED",
          message: meta.message,
          suggestion: meta.suggestion,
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
        code: "INVALID_URL",
        message:
          "Use POST /api/fix with a JSON body containing a Google Maps or Apple Maps URL.",
      },
    },
    405,
    { Allow: "POST" }
  );
}
