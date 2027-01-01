import dns from "node:dns/promises";
import https from "node:https";
import net from "node:net";
import { domainToASCII } from "node:url";
import {
  ALL_ALLOWED_HOSTS,
  MAX_RESPONSE_BYTES,
  REQUEST_TIMEOUT_MS,
} from "./constants";
import type { DnsResolver, HttpResponseData } from "./types";

/**
 * Checks whether an IPv4 address belongs to a private, loopback, link-local,
 * carrier-grade NAT, multicast, documentation, or otherwise reserved range.
 */
export function isPrivateOrReservedIPv4(ip: string): boolean {
  const parts = ip.split(".");
  if (parts.length !== 4) return true;
  const octets = parts.map((p) => Number(p));
  if (octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b, c] = octets as [number, number, number, number];

  // 0.0.0.0/8 ("this" network)
  if (a === 0) return true;
  // 10.0.0.0/8 (RFC1918 private)
  if (a === 10) return true;
  // 100.64.0.0/10 (RFC6598 CGNAT)
  if (a === 100 && b >= 64 && b <= 127) return true;
  // 127.0.0.0/8 (loopback)
  if (a === 127) return true;
  // 169.254.0.0/16 (link-local / cloud metadata 169.254.169.254)
  if (a === 169 && b === 254) return true;
  // 172.16.0.0/12 (RFC1918 private)
  if (a === 172 && b >= 16 && b <= 31) return true;
  // 192.0.0.0/24 (IETF protocol assignments)
  if (a === 192 && b === 0 && c === 0) return true;
  // 192.0.2.0/24 (TEST-NET-1)
  if (a === 192 && b === 0 && c === 2) return true;
  // 192.88.99.0/24 (6to4 relay anycast, deprecated)
  if (a === 192 && b === 88 && c === 99) return true;
  // 192.168.0.0/16 (RFC1918 private)
  if (a === 192 && b === 168) return true;
  // 198.18.0.0/15 (benchmarking)
  if (a === 198 && (b === 18 || b === 19)) return true;
  // 198.51.100.0/24 (TEST-NET-2)
  if (a === 198 && b === 51 && c === 100) return true;
  // 203.0.113.0/24 (TEST-NET-3)
  if (a === 203 && b === 0 && c === 113) return true;
  // 224.0.0.0/4 (multicast) and 240.0.0.0/4 (reserved/broadcast)
  if (a >= 224) return true;

  return false;
}

/**
 * Checks whether an IPv6 address (including IPv4-mapped IPv6) is non-public.
 */
export function isPrivateOrReservedIPv6(rawIp: string): boolean {
  const zoneIndex = rawIp.indexOf("%");
  const ip = (zoneIndex >= 0 ? rawIp.slice(0, zoneIndex) : rawIp)
    .toLowerCase()
    .replace(/^\[|\]$/g, "");

  if (ip === "::" || ip === "::1") return true;

  // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1 or ::ffff:7f00:1
  if (ip.startsWith("::ffff:")) {
    const tail = ip.slice(7);
    if (net.isIPv4(tail)) {
      return isPrivateOrReservedIPv4(tail);
    }
    const hexParts = tail.split(":");
    if (hexParts.length === 2) {
      const hi = Number.parseInt(hexParts[0] ?? "", 16);
      const lo = Number.parseInt(hexParts[1] ?? "", 16);
      if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
        const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
        return isPrivateOrReservedIPv4(ipv4);
      }
    }
    return true;
  }

  // Expand compressed IPv6 to check prefixes cleanly
  const firstGroupHex = ip.split(":")[0] || "0";
  const firstGroup = Number.parseInt(firstGroupHex, 16);
  if (Number.isNaN(firstGroup)) return true;

  // Loopback / unspecified in expanded form
  if (/^(0+:){7}0*[01]$/.test(ip)) return true;

  // fc00::/7 Unique Local Addresses (fc00 - fdff)
  if ((firstGroup & 0xfe00) === 0xfc00) return true;
  // fe80::/10 Link-local (fe80 - febf)
  if ((firstGroup & 0xffc0) === 0xfe80) return true;
  // fec0::/10 Deprecated site-local
  if ((firstGroup & 0xffc0) === 0xfec0) return true;
  // ff00::/8 Multicast
  if ((firstGroup & 0xff00) === 0xff00) return true;
  // 2001:db8::/32 Documentation
  if (ip.startsWith("2001:db8:") || ip.startsWith("2001:0db8:")) return true;
  // 100::/64 Discard-only
  if (ip.startsWith("100::") || ip.startsWith("0100::")) return true;
  // 64:ff9b::/96 NAT64 well-known / local-use
  if (ip.startsWith("64:ff9b:")) return true;

  return false;
}

/**
 * Validates that a resolved IP address is strictly a public, routable IP.
 */
export function isPublicIpAddress(ip: string): boolean {
  const ipVersion = net.isIP(ip);
  if (ipVersion === 4) {
    return !isPrivateOrReservedIPv4(ip);
  }
  if (ipVersion === 6) {
    return !isPrivateOrReservedIPv6(ip);
  }
  return false;
}

/**
 * Normalizes a hostname via lowercasing, trimming trailing dots, and Punycode ASCII conversion.
 * Returns null if the hostname is an IP literal, empty, or fails IDN normalization.
 */
export function normalizeHostname(rawHostname: string): string | null {
  const trimmed = rawHostname.trim().toLowerCase().replace(/\.$/, "");
  if (!trimmed) return null;

  // Reject raw IP literals (IPv4 or bracketed IPv6)
  const unbracketed = trimmed.replace(/^\[|\]$/g, "");
  if (net.isIP(unbracketed) !== 0) {
    return null;
  }

  const ascii = domainToASCII(trimmed);
  if (!ascii) return null;

  // Reject Punycode / IDN homograph variants outright since all allowed Google hosts are pure ASCII
  if (ascii.includes("xn--")) {
    return null;
  }

  return ascii;
}

export function isAllowedMapsHostname(hostname: string): boolean {
  return ALL_ALLOWED_HOSTS.has(hostname);
}

/**
 * Default DNS resolver that returns all A and AAAA records for a hostname.
 */
export const defaultDnsResolver: DnsResolver = async (
  hostname: string
): Promise<string[]> => {
  const records = await dns.lookup(hostname, { all: true, verbatim: true });
  return records.map((r) => r.address);
};

/**
 * Validates DNS resolution for an allowlisted hostname before any socket opens,
 * returning the verified public IP addresses so the socket pins directly to one.
 */
export async function resolveAndVerifyPublicIps(
  hostname: string,
  dnsResolver: DnsResolver = defaultDnsResolver,
  allowedHosts: ReadonlySet<string> = ALL_ALLOWED_HOSTS
): Promise<string[]> {
  if (!allowedHosts.has(hostname)) {
    throw new SecurityValidationError(
      "REDIRECT_SECURITY_REJECTED",
      "Hostname is not in the supported Maps allowlist."
    );
  }

  let addresses: string[];
  try {
    addresses = await dnsResolver(hostname);
  } catch {
    throw new SecurityValidationError(
      "RESOLUTION_FAILED",
      "DNS resolution failed for the target Google Maps host."
    );
  }

  if (!addresses || addresses.length === 0) {
    throw new SecurityValidationError(
      "RESOLUTION_FAILED",
      "DNS returned no addresses for the target host."
    );
  }

  for (const addr of addresses) {
    if (!isPublicIpAddress(addr)) {
      throw new SecurityValidationError(
        "REDIRECT_SECURITY_REJECTED",
        "DNS resolution returned a non-public or reserved IP address."
      );
    }
  }

  return addresses;
}

export class SecurityValidationError extends Error {
  public readonly code:
    | "REDIRECT_SECURITY_REJECTED"
    | "RESOLUTION_FAILED"
    | "TIMEOUT"
    | "UNEXPECTED_RESPONSE";

  constructor(
    code:
      | "REDIRECT_SECURITY_REJECTED"
      | "RESOLUTION_FAILED"
      | "TIMEOUT"
      | "UNEXPECTED_RESPONSE",
    message: string
  ) {
    super(message);
    this.name = "SecurityValidationError";
    this.code = code;
  }
}

/**
 * Executes an HTTPS GET request with manual redirect handling, strict response byte caps,
 * timeout enforcement, and pinned DNS lookup to eliminate DNS rebinding TOCTOU gaps.
 */
export async function safePinnedHttpsGet(
  targetUrl: URL,
  signal: AbortSignal,
  dnsResolver: DnsResolver = defaultDnsResolver,
  allowedHosts: ReadonlySet<string> = ALL_ALLOWED_HOSTS
): Promise<HttpResponseData> {
  if (targetUrl.protocol !== "https:") {
    throw new SecurityValidationError(
      "REDIRECT_SECURITY_REJECTED",
      "Only HTTPS outbound requests are permitted."
    );
  }

  const hostname = normalizeHostname(targetUrl.hostname);
  if (!hostname || !allowedHosts.has(hostname)) {
    throw new SecurityValidationError(
      "REDIRECT_SECURITY_REJECTED",
      "Target hostname is outside the allowed Maps domains."
    );
  }

  const verifiedIps = await resolveAndVerifyPublicIps(
    hostname,
    dnsResolver,
    allowedHosts
  );
  const pinnedIp = verifiedIps[0]!;
  const pinnedFamily = net.isIP(pinnedIp) === 6 ? 6 : 4;

  return new Promise<HttpResponseData>((resolve, reject) => {
    let settled = false;

    const finishError = (err: Error) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    const req = https.request(
      {
        protocol: "https:",
        hostname,
        port: 443,
        path: `${targetUrl.pathname}${targetUrl.search}`,
        method: "GET",
        servername: hostname, // TLS SNI
        lookup: (
          _reqHostname: string,
          options: unknown,
          callback: (
            err: NodeJS.ErrnoException | null,
            address: string | Array<{ address: string; family: number }>,
            family?: number
          ) => void
        ) => {
          // Node 20+ may pass { all: true } in lookup options depending on autoSelectFamily
          if (
            typeof options === "object" &&
            options !== null &&
            "all" in options &&
            (options as { all?: boolean }).all
          ) {
            callback(
              null,
              verifiedIps.map((ip) => ({
                address: ip,
                family: net.isIP(ip) === 6 ? 6 : 4,
              }))
            );
            return;
          }
          callback(null, pinnedIp, pinnedFamily);
        },
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; MapFix/1.0; +https://google-maps-link-fixer.vercel.app)",
          Accept:
            "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9",
          "Cache-Control": "no-cache",
        },
        timeout: REQUEST_TIMEOUT_MS,
      },
      (res) => {
        const status = res.statusCode ?? 0;

        // For 3xx redirects, we do not need the body; destroy stream immediately after reading headers
        if (status >= 300 && status < 400) {
          res.resume();
          if (!settled) {
            settled = true;
            resolve({
              status,
              headers: res.headers,
              body: "",
            });
          }
          return;
        }

        const chunks: Buffer[] = [];
        let totalBytes = 0;

        res.on("data", (chunk: Buffer) => {
          totalBytes += chunk.length;
          if (totalBytes > MAX_RESPONSE_BYTES) {
            res.destroy();
            finishError(
              new SecurityValidationError(
                "UNEXPECTED_RESPONSE",
                "Upstream response exceeded safe size limit."
              )
            );
            return;
          }
          chunks.push(chunk);
        });

        res.on("end", () => {
          if (settled) return;
          settled = true;
          resolve({
            status,
            headers: res.headers,
            body: Buffer.concat(chunks).toString("utf8"),
          });
        });

        res.on("error", (err) => {
          finishError(
            new SecurityValidationError("RESOLUTION_FAILED", err.message)
          );
        });
      }
    );

    const onAbort = () => {
      req.destroy();
      finishError(
        new SecurityValidationError("TIMEOUT", "Request aborted due to timeout.")
      );
    };

    if (signal.aborted) {
      onAbort();
      return;
    }

    signal.addEventListener("abort", onAbort, { once: true });

    req.on("timeout", () => {
      req.destroy();
      finishError(
        new SecurityValidationError(
          "TIMEOUT",
          "Google Maps connection timed out."
        )
      );
    });

    req.on("error", (err) => {
      finishError(
        new SecurityValidationError("RESOLUTION_FAILED", err.message)
      );
    });

    req.end();
  });
}
