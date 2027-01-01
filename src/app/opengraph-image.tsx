import { ImageResponse } from "next/og";

export const alt = "Chiptrakk — Advertising campaigns and hosted ads";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "88px",
          background: "#051a30",
          color: "#ffffff",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 30, fontWeight: 700, letterSpacing: 2 }}>
          CHIPTRAKK
        </div>
        <div style={{ display: "flex", marginTop: 42, fontSize: 66, fontWeight: 700, lineHeight: 1.12 }}>
          Advertising, made clearer.
        </div>
        <div style={{ display: "flex", marginTop: 28, fontSize: 30, color: "#cbd5e1" }}>
          Campaign services and hosted advertisements in one place.
        </div>
        <div style={{ display: "flex", marginTop: 54, fontSize: 23, color: "#94a3b8" }}>
          chiptrakk.com
        </div>
      </div>
    ),
    size,
  );
}
