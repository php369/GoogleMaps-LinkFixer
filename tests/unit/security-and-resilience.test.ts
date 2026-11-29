import { describe, expect, it } from "vitest";
import {
  isPrivateOrReservedIPv4,
  isPrivateOrReservedIPv6,
  isPublicIpAddress,
  resolveAndVerifyPublicIps,
  resolveGoogleMapsLink,
  SecurityValidationError,
} from "@/lib/maps";
import type { HttpResponseData, SafeHttpFetcher } from "@/lib/maps";

function mockChain(
  responses: Array<HttpResponseData | (() => never | Promise<HttpResponseData>)>
): SafeHttpFetcher {
  let step = 0;
  return async () => {
    const current = responses[Math.min(step, responses.length - 1)]!;
    step += 1;
    if (typeof current === "function") {
      return current();
    }
    return current;
  };
}

describe("Deep SSRF, IPv4/IPv6 & DNS Rebinding Protections", () => {
  it("blocks all private, loopback, CGNAT, link-local, metadata, and reserved IPv4 ranges", () => {
    const blockedIpv4 = [
      "0.0.0.0",
      "10.0.0.1",
      "10.255.255.254",
      "100.64.0.1",
      "100.127.255.254",
      "127.0.0.1",
      "127.255.255.254",
      "169.254.169.254",
      "172.16.0.1",
      "172.31.255.254",
      "192.0.0.1",
      "192.0.2.1",
      "192.88.99.1",
      "192.168.0.1",
      "198.18.0.1",
      "198.51.100.1",
      "203.0.113.1",
      "224.0.0.1",
      "255.255.255.255",
    ];
    for (const ip of blockedIpv4) {
      expect(isPrivateOrReservedIPv4(ip)).toBe(true);
      expect(isPublicIpAddress(ip)).toBe(false);
    }

    expect(isPublicIpAddress("142.250.190.78")).toBe(true);
    expect(isPublicIpAddress("8.8.8.8")).toBe(true);
  });

  it("blocks loopback, ULA, link-local, multicast, NAT64, documentation, and IPv4-mapped IPv6 addresses", () => {
    const blockedIpv6 = [
      "::",
      "::1",
      "fe80::1",
      "fe80::1%eth0",
      "fc00::1",
      "fd12:3456:789a::1",
      "fec0::1",
      "ff02::1",
      "2001:db8::1",
      "100::1",
      "64:ff9b::1",
      "::ffff:127.0.0.1",
      "::ffff:10.0.0.1",
      "::ffff:169.254.169.254",
      "::ffff:7f00:1",
      "::ffff:a00:1",
    ];
    for (const ip of blockedIpv6) {
      expect(isPrivateOrReservedIPv6(ip)).toBe(true);
      expect(isPublicIpAddress(ip)).toBe(false);
    }

    expect(isPublicIpAddress("2607:f8b0:4005:80b::200e")).toBe(true);
  });

  it("rejects mixed DNS responses containing any private IP (DNS rebinding defense)", async () => {
    await expect(
      resolveAndVerifyPublicIps("maps.app.goo.gl", async () => [
        "142.250.190.78",
        "10.0.0.5",
      ])
    ).rejects.toThrow(SecurityValidationError);

    await expect(
      resolveAndVerifyPublicIps("maps.app.goo.gl", async () => [
        "2607:f8b0:4005:80b::200e",
        "::1",
      ])
    ).rejects.toThrow(SecurityValidationError);
  });
});

describe("Redirect-Chain Attack Defenses", () => {
  it("blocks open-redirect /url paths, HTTP downgrades, credentials, and non-443 ports mid-chain", async () => {
    const attackTargets = [
      "https://www.google.com/url?q=https://evil.example.com",
      "http://www.google.com/maps/place/Seattle",
      "https://admin:secret@www.google.com/maps/place/Seattle",
      "https://www.google.com:8443/maps/place/Seattle",
      "https://169.254.169.254/latest/meta-data",
      "https://[::1]/maps/place/Test",
      "https://goo.gl/forms/not-maps",
    ];

    for (const target of attackTargets) {
      const res = await resolveGoogleMapsLink("https://maps.app.goo.gl/chain1", {
        fetcher: mockChain([
          { status: 302, headers: { location: "https://maps.app.goo.gl/hop2" }, body: "" },
          { status: 302, headers: { location: target }, body: "" },
        ]),
      });
      expect(res.success).toBe(false);
      if (!res.success) {
        expect(res.error.code).toBe("REDIRECT_SECURITY_REJECTED");
      }
    }
  });

  it("blocks /sorry anti-bot redirects as GOOGLE_ACCESS_DENIED", async () => {
    const res = await resolveGoogleMapsLink("https://maps.app.goo.gl/sorry1", {
      fetcher: mockChain([
        {
          status: 302,
          headers: { location: "https://www.google.com/sorry/index?continue=..." },
          body: "",
        },
      ]),
    });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error.code).toBe("GOOGLE_ACCESS_DENIED");
    }
  });
});

describe("Failure Resilience (Loops, Hops, Timeouts, Interstitials, Unexpected Payloads)", () => {
  it("detects 3-hop redirect loops", async () => {
    const res = await resolveGoogleMapsLink("https://maps.app.goo.gl/nodeA", {
      fetcher: mockChain([
        { status: 302, headers: { location: "https://maps.app.goo.gl/nodeB" }, body: "" },
        { status: 302, headers: { location: "https://maps.app.goo.gl/nodeC" }, body: "" },
        { status: 302, headers: { location: "https://maps.app.goo.gl/nodeA" }, body: "" },
      ]),
    });
    expect(res.success).toBe(false);
    if (!res.success) expect(res.error.code).toBe("REDIRECT_LOOP");
  });

  it("enforces exact maxRedirects boundary", async () => {
    // Succeeds when hops == maxRedirects (2)
    const okRes = await resolveGoogleMapsLink("https://maps.app.goo.gl/start", {
      maxRedirects: 2,
      fetcher: mockChain([
        { status: 302, headers: { location: "https://maps.app.goo.gl/mid" }, body: "" },
        {
          status: 302,
          headers: { location: "https://www.google.com/maps/place/Tokyo/@35.6762,139.6503,12z" },
          body: "",
        },
      ]),
    });
    expect(okRes.success).toBe(true);

    // Fails when hops > maxRedirects
    const failRes = await resolveGoogleMapsLink("https://maps.app.goo.gl/start", {
      maxRedirects: 2,
      fetcher: mockChain([
        { status: 302, headers: { location: "https://maps.app.goo.gl/hop1" }, body: "" },
        { status: 302, headers: { location: "https://maps.app.goo.gl/hop2" }, body: "" },
        { status: 302, headers: { location: "https://maps.app.goo.gl/hop3" }, body: "" },
      ]),
    });
    expect(failRes.success).toBe(false);
    if (!failRes.success) expect(failRes.error.code).toBe("TOO_MANY_REDIRECTS");
  });

  it("maps AbortError timeouts, CAPTCHA, consent pages, and malformed Location headers cleanly", async () => {
    const abortTimeout = await resolveGoogleMapsLink("https://maps.app.goo.gl/abort1", {
      fetcher: async () => {
        const err = new Error("The operation was aborted");
        err.name = "AbortError";
        throw err;
      },
    });
    expect(abortTimeout.success).toBe(false);
    if (!abortTimeout.success) expect(abortTimeout.error.code).toBe("TIMEOUT");

    const recaptchaBody = await resolveGoogleMapsLink("https://maps.app.goo.gl/recap", {
      fetcher: mockChain([
        {
          status: 200,
          headers: { "content-type": "text/html" },
          body: "<html><script src='https://www.google.com/recaptcha/api.js'></script></html>",
        },
      ]),
    });
    expect(recaptchaBody.success).toBe(false);
    if (!recaptchaBody.success) expect(recaptchaBody.error.code).toBe("GOOGLE_ACCESS_DENIED");

    const consentHost = await resolveGoogleMapsLink("https://maps.app.goo.gl/consentHost", {
      fetcher: mockChain([
        {
          status: 302,
          headers: { location: "https://consent.google.com/ml?continue=..." },
          body: "",
        },
      ]),
    });
    expect(consentHost.success).toBe(false);
    if (!consentHost.success) expect(consentHost.error.code).toBe("GOOGLE_ACCESS_DENIED");

    const invalidLoc = await resolveGoogleMapsLink("https://maps.app.goo.gl/badloc", {
      fetcher: mockChain([
        { status: 302, headers: { location: "http://[invalid-ipv6" }, body: "" },
      ]),
    });
    expect(invalidLoc.success).toBe(false);
    if (!invalidLoc.success) expect(invalidLoc.error.code).toBe("UNEXPECTED_RESPONSE");

    const gatewayErr = await resolveGoogleMapsLink("https://maps.app.goo.gl/err503", {
      fetcher: mockChain([{ status: 503, headers: {}, body: "Unavailable" }]),
    });
    expect(gatewayErr.success).toBe(false);
    if (!gatewayErr.success) expect(gatewayErr.error.code).toBe("UNEXPECTED_RESPONSE");
  });
});
