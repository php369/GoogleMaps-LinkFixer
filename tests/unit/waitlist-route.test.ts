import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/waitlist/route";
import { validateWaitlistPayload } from "@/lib/waitlist";

describe("Waitlist payload validation", () => {
  it("accepts valid Early Access payloads and normalizes fields", () => {
    const result = validateWaitlistPayload({
      email: "  Ops@Example.COM ",
      workflow: "both",
      volume: "monthly_1k_5k",
      pricingPreference: "pro_19_monthly",
      useCase: "  Delivery   spreadsheet cleanup  ",
      source: "result?bad=1",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.isHoneypot).toBe(false);
    expect(result.data).toEqual({
      email: "ops@example.com",
      workflow: "both",
      volume: "monthly_1k_5k",
      pricingPreference: "pro_19_monthly",
      useCase: "Delivery spreadsheet cleanup",
      source: "resultbad1",
    });
  });

  it("rejects invalid emails, missing workflow, and invalid volume", () => {
    expect(
      validateWaitlistPayload({
        email: "not-an-email",
        workflow: "csv",
        volume: "one_off_under_1k",
      }).ok
    ).toBe(false);

    expect(
      validateWaitlistPayload({
        email: "valid@example.com",
        workflow: "invalid",
        volume: "one_off_under_1k",
      }).ok
    ).toBe(false);

    expect(
      validateWaitlistPayload({
        email: "valid@example.com",
        workflow: "api",
        volume: "unknown_volume",
      }).ok
    ).toBe(false);
  });

  it("detects honeypot bot submissions cleanly", () => {
    const result = validateWaitlistPayload({
      email: "bot@spam.example",
      workflow: "csv",
      volume: "one_off_under_1k",
      companyWebsite: "https://spam.example",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.isHoneypot).toBe(true);
    }
  });
});

describe("POST /api/waitlist route handler", () => {
  const originalWebhook = process.env.WAITLIST_WEBHOOK_URL;
  const originalResend = process.env.RESEND_API_KEY;
  const originalNotify = process.env.WAITLIST_NOTIFY_EMAIL;

  afterEach(() => {
    if (originalWebhook === undefined) delete process.env.WAITLIST_WEBHOOK_URL;
    else process.env.WAITLIST_WEBHOOK_URL = originalWebhook;

    if (originalResend === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = originalResend;

    if (originalNotify === undefined) delete process.env.WAITLIST_NOTIFY_EMAIL;
    else process.env.WAITLIST_NOTIFY_EMAIL = originalNotify;

    vi.restoreAllMocks();
  });

  it("rejects GET with 405, non-JSON with 415, and oversized payloads with 413", async () => {
    const getRes = await GET();
    expect(getRes.status).toBe(405);

    const textReq = new NextRequest("http://localhost:3000/api/waitlist", {
      method: "POST",
      headers: { "content-type": "text/plain", "x-forwarded-for": "10.9.0.1" },
      body: "email=test@example.com",
    });
    expect((await POST(textReq)).status).toBe(415);

    const bigReq = new NextRequest("http://localhost:3000/api/waitlist", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "10.9.0.2",
      },
      body: JSON.stringify({
        email: "user@example.com",
        workflow: "csv",
        volume: "one_off_under_1k",
        useCase: "x".repeat(3000),
      }),
    });
    expect((await POST(bigReq)).status).toBe(413);
  });

  it("accepts a valid submission and forwards to configured HTTPS webhook", async () => {
    process.env.WAITLIST_WEBHOOK_URL = "https://hooks.example.com/waitlist";
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const req = new NextRequest("http://localhost:3000/api/waitlist", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "10.9.0.3",
      },
      body: JSON.stringify({
        email: "founder@logistics.io",
        workflow: "csv",
        volume: "one_off_under_1k",
        pricingPreference: "credit_pack_9",
        useCase: "Clean 600 delivery pins from WhatsApp",
        source: "result",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { success: boolean; message: string };
    expect(body.success).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls[0]?.[0]).toBe("https://hooks.example.com/waitlist");
  });

  it("formats Discord webhooks with content and disabled @everyone mentions", async () => {
    process.env.WAITLIST_WEBHOOK_URL =
      "https://discord.com/api/webhooks/123456789/secret-token";
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 204 }));

    const req = new NextRequest("http://localhost:3000/api/waitlist", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "10.9.0.10",
      },
      body: JSON.stringify({
        email: "ops@delivery.io",
        workflow: "both",
        volume: "monthly_1k_5k",
        pricingPreference: "pro_19_monthly",
        useCase: "@everyone check this",
        source: "nav",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const bodyArg = JSON.parse(
      String(fetchSpy.mock.calls[0]?.[1]?.body ?? "{}")
    ) as {
      content?: string;
      allowed_mentions?: { parse: string[] };
    };
    expect(bodyArg.content).toContain("ops@delivery.io");
    expect(bodyArg.allowed_mentions).toEqual({ parse: [] });
  });

  it("silently drops honeypot submissions without firing webhook", async () => {
    process.env.WAITLIST_WEBHOOK_URL = "https://hooks.example.com/waitlist";
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const req = new NextRequest("http://localhost:3000/api/waitlist", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "10.9.0.4",
      },
      body: JSON.stringify({
        email: "spam@bot.test",
        workflow: "api",
        volume: "monthly_25k_plus",
        companyWebsite: "http://buy-stuff.example",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("returns 400 on invalid email and 429 after exceeding per-IP rate limit", async () => {
    const badReq = new NextRequest("http://localhost:3000/api/waitlist", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "10.9.0.5",
      },
      body: JSON.stringify({
        email: "bad-email",
        workflow: "csv",
        volume: "one_off_under_1k",
      }),
    });
    expect((await POST(badReq)).status).toBe(400);

    const logSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    for (let i = 0; i < 5; i++) {
      const okReq = new NextRequest("http://localhost:3000/api/waitlist", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "10.9.0.99",
        },
        body: JSON.stringify({
          email: `user${i}@example.com`,
          workflow: "csv",
          volume: "one_off_under_1k",
        }),
      });
      expect((await POST(okReq)).status).toBe(200);
    }

    const limitedReq = new NextRequest("http://localhost:3000/api/waitlist", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "10.9.0.99",
      },
      body: JSON.stringify({
        email: "user6@example.com",
        workflow: "csv",
        volume: "one_off_under_1k",
      }),
    });
    const limitedRes = await POST(limitedReq);
    expect(limitedRes.status).toBe(429);
    expect(logSpy).toHaveBeenCalled();
  });
});
