# MapFix

**Fix and convert Google Maps short links into clean, direct, shareable location URLs.**

MapFix is a free, open-source, privacy-focused web utility built with Next.js and TypeScript. When shortened Google Maps URLs (`maps.app.goo.gl` or legacy `goo.gl/maps`) stall in embedded webviews, fail to redirect, or behave inconsistently across devices, MapFix resolves the redirect server-side, validates the destination structure, strips share-sheet tracking parameters, and generates a clean, direct `www.google.com/maps` link.

> **Disclaimer:** MapFix is an independent utility and is not affiliated with, endorsed by, or sponsored by Google LLC.

---

## Screenshots

Add screenshots of the deployed application here before publishing releases:

- **Homepage & Link Fixer (`hero`):** `<!-- TODO: Add docs/screenshots/home-light.png -->`
- **Resolved Destination Readout:** `<!-- TODO: Add docs/screenshots/resolved-result.png -->`
- **Dark Mode View:** `<!-- TODO: Add docs/screenshots/home-dark.png -->`

---

## Features

- **Server-Side Short Link Resolution:** Expands `https://maps.app.goo.gl/...` and legacy `https://goo.gl/maps/...` URLs without browser extensions, accounts, or Google Maps API keys.
- **Destination Semantics Preservation:** Distinguishes between **Place**, **Directions**, **Search**, **Coordinates / Dropped Pin**, and **Other Maps destinations**—never flattening routes or dropped pins into unrelated text searches.
- **Tracking Clutter Removal:** Strips sharing/tracking parameters (`g_ep`, `g_st`, `entry`, `lucs`, `skid`, `coh`, `shorturl`, `utm_*`, `fbclid`, `gclid`) while keeping Place IDs, coordinates, queries, and route waypoints intact.
- **10-Stage Validation & SSRF Protection:** Strict hostname allowlisting, HTTPS-only outbound requests, DNS resolution verification with IP pinning against DNS rebinding, redirect-loop detection, hop caps, response-size caps, and IP rate limiting.
- **Honest Failure Handling:** Never fabricates a destination or returns the original short link as fixed when Google blocks automated requests, returns a CAPTCHA/consent screen, or times out.
- **SEO & Accessibility Ready:** Server-rendered informational pages, Next.js Metadata API, `sitemap.xml`, `robots.txt`, JSON-LD (`WebSite`, `WebApplication`, `FAQPage`), WCAG 2.2 AA-oriented focus/ARIA support, and light/dark mode.

---

## Technology Stack

- **Framework:** Next.js 16 (App Router)
- **Language:** TypeScript (strict mode)
- **Styling:** Tailwind CSS v4
- **Icons:** Lucide React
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

## Local Development & Installation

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

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Verification Scripts

```bash
pnpm lint         # Run ESLint across the codebase
pnpm typecheck    # Run TypeScript compiler check (tsc --noEmit)
pnpm test         # Run deterministic unit tests with mocked network responses
pnpm build        # Verify Next.js production build
```

Optional live integration check against real Google Maps short links (kept separate from CI because Google responses can vary or rate-limit):

```bash
pnpm test:integration
```

---

## Environment Variables

See [`.env.example`](.env.example):

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | No | `https://google-maps-link-fixer.vercel.app` | Canonical base URL used for metadata, canonical links, `sitemap.xml`, `robots.txt`, and JSON-LD. |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | No | — | Optional Google Search Console HTML meta verification token. |

No database credentials or Google Maps API keys are required.

---

## API Documentation

### `POST /api/fix`

**Request Headers:**
`Content-Type: application/json`

**Request Body:**
```json
{
  "url": "https://maps.app.goo.gl/example"
}
```

**Success Response (`200 OK`):**
```json
{
  "success": true,
  "classification": "VALID_SHORT_MAPS_URL",
  "originalUrl": "https://maps.app.goo.gl/example",
  "resolvedUrl": "https://www.google.com/maps/place/...",
  "directUrl": "https://www.google.com/maps/place/...",
  "destinationType": "place",
  "verificationStatus": "verified",
  "placeVerificationNote": "URL destination structure verified. Real-world place existence is not independently verified without Google Places API access.",
  "extracted": {
    "type": "place",
    "verificationStatus": "verified",
    "coordinates": { "lat": 37.8199286, "lng": -122.4782551, "zoom": 17 },
    "placeName": "Golden Gate Bridge",
    "strippedTrackingParams": ["entry", "g_ep"]
  },
  "redirectCount": 1
}
```

**Failure Response (`4xx` / `5xx`):**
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

## Security Considerations

Because MapFix accepts user-supplied URLs and performs outbound server-side HTTP requests, SSRF and abuse controls are built directly into the resolution engine:

1. **Strict Hostname Allowlisting:** Only `maps.app.goo.gl`, `goo.gl/maps/...`, `google.com/maps/...`, `www.google.com/maps/...`, and `maps.google.com` are accepted. Punycode/IDN homographs, embedded credentials, non-standard ports, and deceptive domains (e.g., `google.com.example.org`) are rejected.
2. **HTTPS-Only Outbound Requests:** Non-HTTPS inputs and HTTP redirect downgrades are rejected.
3. **DNS Rebinding & Private IP Blocking:** Before connecting, `resolveAndVerifyPublicIps` verifies all A/AAAA records are public, routable IPs (blocking loopback, RFC1918, CGNAT, link-local/cloud metadata `169.254.169.254`, ULA, and IPv4-mapped IPv6) and pins the socket directly to the verified IP.
4. **Hop, Time, and Size Caps:** Maximum 8 redirect hops, 8-second request timeout, 256 KB upstream body cap, and 4 KB JSON request body cap.
5. **Rate Limiting & Zero Persistence:** In-memory sliding-window IP rate limiter (`20 req/min` per instance) with no database or URL logging.

See [`SECURITY.md`](SECURITY.md) for vulnerability reporting instructions.

---

## SEO & Google Search Console Setup

MapFix implements server-rendered content, canonical URLs, `robots.txt` (`/robots.txt`), `sitemap.xml` (`/sitemap.xml`), Open Graph images, and JSON-LD structured data across:

- `/` (Primary Link Fixer + FAQ + Technical Guide)
- `/how-to-fix-google-maps-links`
- `/why-google-maps-links-are-not-opening`
- `/how-to-share-direct-google-maps-links`
- `/about`, `/privacy`, `/terms`

### Preparing Google Search Console on Vercel

1. **Deploy to Vercel** and note your assigned `.vercel.app` URL (e.g., `https://your-project.vercel.app`).
2. **Set `NEXT_PUBLIC_SITE_URL`** in Vercel Project Settings &rarr; Environment Variables to match that exact `https://` URL, then redeploy so canonical tags and `sitemap.xml` match your deployment URL.
3. **Add Property in Google Search Console:** Open [Google Search Console](https://search.google.com/search-console), choose **URL prefix**, and enter `https://your-project.vercel.app`.
4. **Verify Ownership:** Choose **HTML tag**, copy only the `content="..."` token, set `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` in Vercel Environment Variables, redeploy, and click **Verify** in Search Console.
5. **Submit Sitemap:** In Search Console &rarr; **Sitemaps**, submit `sitemap.xml` (`https://your-project.vercel.app/sitemap.xml`).
6. **Inspect & Monitor:** Use **URL Inspection** to check crawlability and monitor **Performance** / **Pages** reports over time as Google crawls and indexes the pages.

---

## Deployment on Vercel

1. Create a new public repository on GitHub and push this codebase.
2. Log in to [Vercel](https://vercel.com) (Hobby plan is sufficient for non-commercial open-source use) and click **Add New &rarr; Project**.
3. Import your GitHub repository. Vercel automatically detects Next.js and `pnpm`.
4. Add `NEXT_PUBLIC_SITE_URL` set to your Vercel production URL (update it after the first deploy if the subdomain changed).
5. Click **Deploy** and verify `/`, `/api/fix`, `/sitemap.xml`, and `/robots.txt`.

---

## Suggested GitHub Repository Topics

`google-maps`, `google-maps-link`, `url-shortener`, `link-fixer`, `nextjs`, `typescript`, `open-source`, `utility`

---

## Contributing

Contributions are welcome! Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening a pull request.

## License

Released under the [MIT License](LICENSE).
