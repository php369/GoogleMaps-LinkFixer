import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/fix/route";

describe("POST /api/fix route handler", () => {
  it("rejects GET requests with 405", async () => {
    const res = await GET();
    expect(res.status).toBe(405);
  });

  it("rejects non-JSON content types with 415", async () => {
    const req = new NextRequest("http://localhost:3000/api/fix", {
      method: "POST",
      headers: { "content-type": "text/plain", "x-forwarded-for": "10.1.1.1" },
      body: "https://www.google.com/maps/place/Paris",
    });
    const res = await POST(req);
    expect(res.status).toBe(415);
  });

  it("rejects oversized JSON payloads with 413", async () => {
    const req = new NextRequest("http://localhost:3000/api/fix", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "10.1.1.2",
      },
      body: JSON.stringify({ url: `https://www.google.com/maps/place/${"x".repeat(5000)}` }),
    });
    const res = await POST(req);
    expect(res.status).toBe(413);
  });

  it("resolves a valid full Google Maps URL cleanly", async () => {
    const req = new NextRequest("http://localhost:3000/api/fix", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "10.1.1.3",
      },
      body: JSON.stringify({
        url: "https://www.google.com/maps/place/Louvre+Museum/@48.8606111,2.337644,17z/data=!3m1!4b1!4m6!3m5!1s0x47e671d877937b0f:0xb975fcfa192f84d4!8m2!3d48.8606111!4d2.337644?entry=ttu",
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      success: boolean;
      destinationType: string;
      directUrl: string;
      appleMaps: { supported: boolean; url?: string };
      plusCode: { supported: boolean; code?: string };
    };
    expect(body.success).toBe(true);
    expect(body.destinationType).toBe("place");
    expect(body.directUrl).toBe(
      "https://www.google.com/maps/place/Louvre+Museum/@48.8606111,2.337644,17z/data=!3m1!4b1!4m6!3m5!1s0x47e671d877937b0f:0xb975fcfa192f84d4!8m2!3d48.8606111!4d2.337644"
    );
    expect(body.appleMaps.supported).toBe(true);
    expect(body.appleMaps.url).toContain("https://maps.apple.com/place?coordinate=48.8606111%2C2.337644");
    expect(body.plusCode.supported).toBe(true);
    expect(body.plusCode.code).toMatch(/^[23456789CFGHJMPQRVWX]{8}\+[23456789CFGHJMPQRVWX]{2,3}$/);
  });

  it("returns safe error payload without stack traces on invalid URL or unexpected exception", async () => {
    const badReq = new NextRequest("http://localhost:3000/api/fix", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "10.1.1.4",
      },
      body: JSON.stringify({ url: "https://example.com/not-google" }),
    });
    const badRes = await POST(badReq);
    expect(badRes.status).toBe(400);
    const badBody = (await badRes.json()) as {
      success: boolean;
      error: { code: string; message: string };
    };
    expect(badBody.success).toBe(false);
    expect(badBody.error.code).toBe("UNSUPPORTED_DOMAIN");

    // Simulate unexpected internal failure during request body reading
    const brokenReq = {
      headers: new Headers({
        "content-type": "application/json",
        "x-forwarded-for": "10.1.1.5",
      }),
      text: vi.fn().mockRejectedValue(new Error("Simulated internal stream failure")),
    } as unknown as NextRequest;

    const errRes = await POST(brokenReq);
    expect(errRes.status).toBe(500);
    const errText = await errRes.text();
    expect(errText).not.toContain("Simulated internal stream failure");
    expect(errText).toContain("RESOLUTION_FAILED");
  });
});
