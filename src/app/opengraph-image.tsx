import { ImageResponse } from "next/og";

export const alt = "Dream Stays, Hazaribagh";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", background: "#253D32", color: "#F7F4EE", padding: 80, position: "relative" }}>
      <div style={{ position: "absolute", left: 60, top: 0, bottom: 0, width: 0, borderLeft: "2px dashed #C5A572" }} />
      <div style={{ position: "absolute", top: 150, left: 0, right: 0, height: 0, borderTop: "2px dashed #C5A572" }} />
      <div style={{ position: "absolute", left: 53, top: 143, width: 16, height: 16, borderRadius: 8, background: "#C5A572" }} />
      <div style={{ fontSize: 150, letterSpacing: -6, lineHeight: 1 }}>Dream Stays</div>
      <div style={{ fontSize: 38, marginTop: 24 }}>A homestay in Hazaribagh, Jharkhand</div>
    </div>,
    size,
  );
}
