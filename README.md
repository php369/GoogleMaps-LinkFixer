# MapFix – Google Maps Link Fixer

**An independent, free, open-source utility that resolves Google Maps short links into direct URLs, converts links both ways between Google Maps and Apple Maps, and extracts verified coordinates and Plus Codes when available.**

**Live Site:** [https://google-maps-link-fixer.vercel.app/](https://google-maps-link-fixer.vercel.app/)

When shortened Google Maps URLs (`maps.app.goo.gl` or legacy `goo.gl/maps`) stall in embedded webviews, fail to redirect across browsers, or get stuck loading on iPhone or desktop—or when you receive an Apple Maps link (`maps.apple.com`) on Android or Windows—MapFix resolves and converts the URL cleanly into direct Google Maps and Apple Maps links alongside exact coordinates and a Plus Code when available.

> **Disclaimer:** MapFix is an independent utility and is not affiliated with, endorsed by, or sponsored by Google LLC or Apple Inc.

---

## Features

- **Server-Side Short Link Expansion:** Resolves `https://maps.app.goo.gl/...` and legacy `https://goo.gl/maps/...` links without browser extensions, accounts, or Google Maps API keys.
- **Two-Way Google Maps ↔ Apple Maps Conversion:** Converts Google Maps links into `https://maps.apple.com/...` alternatives AND converts Apple Maps links (`maps.apple.com/place`, `/search`, `/directions`, and classic `?ll=`, `?sll=`, `?q=`, `?address=`, `?daddr=` URLs) into official `https://www.google.com/maps/...` links—while explicitly withholding conversion for provider-only IDs (Google Place ID-only, Apple `place-id`/`auid`-only, opaque `maps.apple/p/...` links) and map-center-only URLs.
- **Verified Coordinates & Open Location Code (Plus Codes):** Preserves verified destination coordinates with original decimal or DMS arcsecond precision (strictly separating viewport-only `/@lat,lng`, `center=`, and query-biased `ll=` map centers) and encodes global Plus Codes locally using Google's official open-source Open Location Code algorithm. Plain coordinate URLs (such as `?q=lat,lng` or standalone `?ll=lat,lng`) encode a coordinate pin and Plus Code representing those supplied coordinates, not a verified business listing.
- **Destination Semantics Preservation:** Distinguishes **Place**, **Directions** (including incomplete `/maps/dir/?api=1` links), **Search**, **Coordinates / Dropped Pin** (including `0,0` and DMS coordinates), **Shortlists** (`map_action=shortlist&place_ids=...`), and **Placelists** (`/maps/placelists/list/...`)—never flattening routes or dropped pins into generic text searches.
- **Tracking & Sharing Parameter Removal:** Strips known share-sheet and ad-tracking parameters (`g_ep`, `g_st`, `entry`, `lucs`, `skid`, `coh`, `shh`, `shs`, `shorturl`, `ts`, `utm_*`, `fbclid`, `gclid`, `dclid`, `msclkid`) while keeping Place IDs (`query_place_id`, `place_id`, `ftid`, `cid`), coordinates, and route parameters intact.
- **Transparent Status Labeling:** Clearly communicates whether a link was **Resolved / Verified Structure**, **Accepted · Unverified**, **Incomplete**, or **Rejected**.
- **10-Stage Validation & SSRF Defense:** Strict hostname allowlisting, HTTPS-only outbound requests, DNS resolution validation with socket IP pinning, redirect-loop detection, hop caps, payload/response size limits, and per-instance IP rate limiting.
- **SEO & Accessibility Ready:** Server-rendered informational guides, Next.js Metadata API, `sitemap.xml`, `robots.txt`, dynamic Open Graph image (`Paste → Resolve → Copy`), JSON-LD (`WebSite`, `WebApplication`, `FAQPage`), WCAG-oriented focus/ARIA support, and default light mode with optional dark mode toggle.

---

## Screenshots

### Homepage (Light Mode)
![MapFix – Google Maps Link Fixer homepage in light mode showing the URL input bar, status badge guide, and clean editorial layout](docs/screenshots/homepage-light.png)

### Resolved Link & Inline Actions
![MapFix – Google Maps Link Fixer displaying a resolved maps.app.goo.gl short link with inline Copy Fixed Link, Open in Maps, and Reset actions](docs/screenshots/resolved-result.png)

### Homepage (Dark Mode)
![MapFix – Google Maps Link Fixer homepage in dark mode](docs/screenshots/homepage-dark.png)

---

## Technology Stack

- **Framework:** Next.js 16 (App Router)
- **Language:** TypeScript (strict mode)
- **Styling:** Tailwind CSS v4
- **Icons:** Lucide React
- **Analytics:** Cookieless Vercel Web Analytics (`@vercel/analytics/next`)
- **Runtime:** Node.js (for `POST /api/fix` SSRF-safe HTTPS resolution)
- **Testing:** Vitest
- **Package Manager:** pnpm
- **Hosting:** Vercel (Hobby plan compatible, zero database)

---

## Architecture Overview

```mermaid
flowchart LR
    U["User Browser (iOS / Android / Desktop)"] -->|"1. Paste Maps URL"| UI["MapLinkFixer Client UI"]
    UI -->|"2. POST /api/fix (JSON <= 4 KB)"| API["API Route (/api/fix, Node.js)"]
    API -->|"3. Rate Limit + Payload Check"| PIPE["10-Stage Validation Pipeline"]
    PIPE -->|"4. Classify URL"| CLS["classifier.ts"]
    CLS -->|"Short Link (maps.app.goo.gl / goo.gl/maps)"| SEC["security.ts (DNS Pinning + SSRF Guard)"]
    SEC -->|"5. Manual HTTPS Redirects (<= 8 hops)"| GOOG["Google Maps Servers"]
    GOOG -->|"301/302 Location"| SEC
    SEC -->|"6. Validate Hop & Interstitials"| DST["destination.ts"]
    CLS -->|"Full Maps URL (google.com/maps / maps.google.com)"| DST
    DST -->|"7. Extract Semantics, Strip Tracking, Verify Output"| API
    API -->|"8. Structured JSON Result / Honest Error"| UI
```

---

## Supported URL Formats

| Format | Example | Support |
| --- | --- | --- |
| Modern Google Short Link | `https://maps.app.goo.gl/...` | Resolved server-side via HTTPS redirects |
| Legacy Google Short Link | `https://goo.gl/maps/...` | Resolved server-side (`/maps/` path required) |
| Full Google Maps URL | `https://www.google.com/maps/...` & `https://google.com/maps/...` | Validated, inspected, and cleaned directly |
| Classic Google Subdomain | `https://maps.google.com/...` | Normalized to `www.google.com/maps` and cleaned |
| Apple Maps Unified & Classic | `https://maps.apple.com/...` (`beta.maps.apple.com`) | Parsed locally and converted to direct Google Maps URL + Coordinates + Plus Code |
| Apple Maps Short Link | `https://maps.apple/p/...` | Resolved via isolated Apple-only HTTPS allowlist when it redirects to coordinates/address; otherwise reports honest caveat |

Unsupported domains, deceptive lookalikes (e.g., `google.com.example.org`), non-Maps Google services (e.g., `google.com/search`, `goo.gl/forms`), embedded credentials, non-443 ports, and non-HTTPS schemes are rejected.

---

## Security Model & Known Limitations

### Security Controls
1. **Strict Hostname Allowlisting:** Google Maps inputs and redirects are strictly limited to `maps.app.goo.gl`, `goo.gl/maps/...`, `google.com/maps/...`, `www.google.com/maps/...`, and `maps.google.com`. Apple Maps inputs and short-link redirects use a separate isolated allowlist (`maps.apple.com`, `beta.maps.apple.com`, `maps.apple/p/...`) so Google short links can never redirect to Apple hosts and vice versa. Punycode/IDN homographs and IP literals are rejected.
2. **HTTPS-Only Outbound Requests:** Non-HTTPS inputs and HTTP redirect downgrades are rejected.
3. **DNS Rebinding & Private IP Blocking:** Before connecting, `resolveAndVerifyPublicIps` verifies every A/AAAA record is a public, routable IP (blocking loopback, RFC1918, CGNAT `100.64.0.0/10`, link-local/cloud metadata `169.254.169.254`, ULA, multicast, and IPv4-mapped IPv6) and pins the socket directly to the verified IP.
4. **Hop, Time, and Size Caps:** Maximum 8 redirect hops, 8-second request timeout, 256 KB upstream response limit, and 4 KB JSON request body limit.
5. **Zero Link Persistence & Cookieless Analytics:** Submitted URLs are never stored in a database or logged by the application; API errors never expose stack traces. MapFix uses no advertising trackers, cross-site tracking, or marketing cookies, and relies solely on cookieless Vercel Web Analytics (`@vercel/analytics/next`) for aggregate page-view measurement.
6. **Rate Limiting (Serverless Caveat):** `/api/fix` applies a sliding-window in-memory IP rate limiter (`20 req/min`). Because Vercel executes serverless functions across ephemeral instances, this rate limiter is **per active instance**—it mitigates single-instance bursts without external Redis/DB dependencies, and is **not** globally consistent distributed rate limiting.

### Known Limitations
- **Google Anti-Bot / Consent Walls:** Google servers may occasionally respond to datacenter IPs with HTTP 429/403, a CAPTCHA, or a consent interstitial. MapFix reports these honestly and never fabricates a destination.
- **No Google Places API Calls:** MapFix verifies URL structure and identifiers (`ChIJ...`, `ftid`, coordinates), not real-world business existence or opening hours.
- **Apple Maps Conversion Boundaries:** Google Place IDs (`ChIJ...`) and Feature IDs (`ftid`) are not interchangeable with Apple Place IDs. Apple Maps URLs are generated only when usable coordinates, place names, addresses, search queries, or routes are present, and Apple Maps may resolve a business or search differently from Google Maps.
- **Plus Code Precision:** Global Open Location Codes are computed locally from verified destination coordinates (never viewport-only `/@lat,lng` camera centers) and cannot exceed the precision present in the source URL.

See [`SECURITY.md`](SECURITY.md) for vulnerability reporting instructions.

---

## Local Development

### Prerequisites
- Node.js `>= 20.0.0`
- `pnpm` (`corepack enable` or `npm install -g pnpm`)

### Setup

```bash
git clone https://github.com/php369/GoogleMaps-LinkFixer.git
cd GoogleMaps-LinkFixer
pnpm install
cp .env.example .env.local
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

### Verification Scripts

```bash
pnpm lint         # ESLint check
pnpm typecheck    # TypeScript strict check (tsc --noEmit)
pnpm test         # Deterministic unit tests with mocked network responses
pnpm build        # Next.js production build (next build --webpack)
```

Optional live integration check against real Google Maps short links (excluded from CI):

```bash
pnpm test:integration
```

---

## Environment Variables

See [`.env.example`](.env.example):

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | No | `https://google-maps-link-fixer.vercel.app` | Canonical base URL for metadata, canonical tags, `sitemap.xml`, `robots.txt`, and JSON-LD. |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | No | — | Google Search Console HTML meta verification token (value of `content="..."`). |
| `WAITLIST_WEBHOOK_URL` | No | — | Optional HTTPS webhook (Discord, Slack, Google Apps Script, Formspree, or custom JSON endpoint) to receive `/bulk` Early Access waitlist signups. |
| `RESEND_API_KEY` | No | — | Optional Resend API key to email waitlist signups to `WAITLIST_NOTIFY_EMAIL` (fallback if `WAITLIST_WEBHOOK_URL` is unset). |
| `WAITLIST_NOTIFY_EMAIL` | No | — | Destination email address for Resend waitlist notifications. |

---

## API Documentation

### `POST /api/fix`

**Headers:** `Content-Type: application/json`

**Request:**
```json
{
  "url": "https://maps.app.goo.gl/example"
}
```

**Success (`200 OK`):**
```json
{
  "success": true,
  "sourceProvider": "google",
  "classification": "VALID_SHORT_MAPS_URL",
  "resolutionKind": "resolved",
  "originalUrl": "https://maps.app.goo.gl/example",
  "resolvedUrl": "https://www.google.com/maps/place/...",
  "directUrl": "https://www.google.com/maps/place/...",
  "destinationType": "place",
  "verificationStatus": "verified",
  "placeVerificationNote": "Destination identifiers extracted from URL. Real-world place existence is not checked against the Google Places API.",
  "extracted": {
    "type": "place",
    "verificationStatus": "verified",
    "coordinates": {
      "lat": 37.8199286,
      "lng": -122.4782551,
      "latText": "37.8199286",
      "lngText": "-122.4782551",
      "source": "data_pin"
    },
    "placeName": "Golden Gate Bridge",
    "strippedTrackingParams": ["entry", "g_ep"]
  },
  "appleMaps": {
    "supported": true,
    "url": "https://maps.apple.com/place?coordinate=37.8199286%2C-122.4782551&name=Golden%20Gate%20Bridge",
    "kind": "place",
    "note": "Uses extracted coordinates and name; Apple Maps may display a different listing or presentation than Google Maps."
  },
  "plusCode": {
    "supported": true,
    "code": "849VRG9C+XM9",
    "codeLength": 11,
    "areaDescription": "~2.8 × 3.5 m grid area",
    "note": "Encodes the supplied coordinates (~2.8 × 3.5 m grid area at equator)—not a verified business or building."
  },
  "redirectCount": 1
}
```

**Failure (`4xx` / `5xx`):**
```json
{
  "success": false,
  "classification": "UNRESOLVABLE_SHORT_LINK",
  "error": {
    "code": "GOOGLE_ACCESS_DENIED",
    "message": "Google Maps did not allow this automated request. Try again later or share the full location URL.",
    "suggestion": "Open the link on your device if possible, or open Google Maps and copy the full address bar URL or use Share > Copy link."
  }
}
```

**Error Codes:** `INVALID_URL`, `UNSUPPORTED_DOMAIN`, `NOT_A_MAPS_URL`, `SHORT_LINK_NOT_FOUND`, `GOOGLE_ACCESS_DENIED`, `REDIRECT_SECURITY_REJECTED`, `REDIRECT_LOOP`, `TOO_MANY_REDIRECTS`, `TIMEOUT`, `DESTINATION_UNVERIFIED`, `RATE_LIMITED`, `UNEXPECTED_RESPONSE`, `PAYLOAD_TOO_LARGE`, `RESOLUTION_FAILED`.

---

## Google Search Console & Vercel Setup

1. **Add URL-prefix property** in [Google Search Console](https://search.google.com/search-console) for `https://google-maps-link-fixer.vercel.app/`.
2. **Obtain the HTML meta verification token** from Search Console (copy only the `content="..."` value).
3. **Configure the token** in Vercel → Project Settings → Environment Variables (`NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`, Type: **Config**) alongside `NEXT_PUBLIC_SITE_URL=https://google-maps-link-fixer.vercel.app`.
4. **Deploy / Redeploy** the application so the verification `<meta name="google-site-verification" ...>` tag renders in server-generated HTML.
5. **Verify ownership** in Google Search Console.
6. **Submit the sitemap:** `https://google-maps-link-fixer.vercel.app/sitemap.xml`.
7. **Use URL Inspection** in Search Console to monitor individual canonical pages (`/`, `/bulk`, `/apple-maps-to-google-maps`, `/about`, `/how-to-fix-google-maps-links`, `/why-google-maps-links-are-not-opening`, `/how-to-share-direct-google-maps-links`, `/privacy`, `/terms`).

---

## GitHub Repository Topics

`google-maps`, `google-maps-link-fixer`, `google-maps-links`, `maps-app-goo-gl`, `apple-maps`, `plus-codes`, `open-location-code`, `url-converter`, `url-resolver`, `nextjs`, `typescript`, `open-source`, `utility`

---

## Contributing

Contributions are welcome! Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening a pull request.

## License

Released under the [MIT License](LICENSE).
