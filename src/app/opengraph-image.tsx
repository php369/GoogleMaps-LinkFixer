import { ImageResponse } from "next/og";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export const alt =
  "MapFix – Google Maps Link Fixer & Apple Maps Converter: Paste, Resolve, and Convert maps links";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#f8f8f7",
          backgroundImage:
            "linear-gradient(to right, rgba(15, 82, 186, 0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(15, 82, 186, 0.05) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
          padding: "56px 64px",
          fontFamily: "sans-serif",
        }}
      >
        {/* Brand Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "52px",
                height: "52px",
                borderRadius: "12px",
                backgroundColor: "#0f52ba",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#ffffff",
                fontSize: "26px",
                fontWeight: 800,
              }}
            >
              M
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span
                style={{
                  fontSize: "30px",
                  fontWeight: 800,
                  color: "#111827",
                  letterSpacing: "-0.02em",
                }}
              >
                MapFix
              </span>
              <span
                style={{
                  fontSize: "18px",
                  fontWeight: 600,
                  color: "#0f52ba",
                }}
              >
                Google Maps Link Fixer
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              backgroundColor: "#ffffff",
              border: "2px solid #e5e7eb",
              borderRadius: "12px",
              padding: "12px 20px",
              fontSize: "20px",
              fontWeight: 700,
              color: "#111827",
            }}
          >
            <span>Paste</span>
            <span style={{ color: "#0f52ba" }}>&rarr;</span>
            <span>Resolve</span>
            <span style={{ color: "#0f52ba" }}>&rarr;</span>
            <span>Copy</span>
          </div>
        </div>

        {/* Core Message */}
        <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "960px" }}>
          <div
            style={{
              fontSize: "56px",
              fontWeight: 800,
              lineHeight: 1.1,
              color: "#111827",
              letterSpacing: "-0.03em",
            }}
          >
            Your Google Maps link should just work.
          </div>
          <div
            style={{
              fontSize: "25px",
              lineHeight: 1.4,
              color: "#4b5563",
            }}
          >
            Fix Google Maps short links into direct URLs, convert both ways
            between Google Maps and Apple Maps, and extract verified
            coordinates and Plus Codes.
          </div>
        </div>

        {/* Footer Strip */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "2px solid #e5e7eb",
            paddingTop: "22px",
            fontSize: "20px",
            color: "#6b7280",
          }}
        >
          <span>Google Maps &harr; Apple Maps &middot; Coordinates &middot; Plus Codes</span>
          <span>Independent Open-Source Utility</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
