import { ImageResponse } from "next/og";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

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
          backgroundColor: "#faf9f6",
          backgroundImage:
            "linear-gradient(to right, rgba(15, 82, 186, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(15, 82, 186, 0.06) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
          padding: "64px",
          fontFamily: "sans-serif",
        }}
      >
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
              fontSize: "28px",
              fontWeight: 700,
            }}
          >
            M
          </div>
          <span
            style={{
              fontSize: "32px",
              fontWeight: 700,
              color: "#111827",
              letterSpacing: "-0.02em",
            }}
          >
            MapFix
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "920px" }}>
          <div
            style={{
              fontSize: "58px",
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
              fontSize: "26px",
              lineHeight: 1.4,
              color: "#4b5563",
            }}
          >
            Convert maps.app.goo.gl short links into clean, direct, shareable
            Google Maps URLs. Free, open-source, no installation required.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "2px solid #e3e6ec",
            paddingTop: "24px",
            fontSize: "20px",
            color: "#6b7280",
          }}
        >
          <span>maps.app.goo.gl &rarr; www.google.com/maps</span>
          <span>Independent Open-Source Utility</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
