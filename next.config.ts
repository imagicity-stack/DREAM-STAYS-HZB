import type { NextConfig } from "next";

const storageOrigin = process.env.NEXT_PUBLIC_FIREBASE_EMULATOR === "true" ? " http://127.0.0.1:* ws://127.0.0.1:*" : "";
const dev = process.env.NODE_ENV === "development";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""} https://apis.google.com https://www.google.com https://www.gstatic.com`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://firebasestorage.googleapis.com https://*.gstatic.com https://*.googleusercontent.com${storageOrigin}`,
  `media-src 'self' blob: https://firebasestorage.googleapis.com${storageOrigin}`,
  "font-src 'self'",
  `connect-src 'self' https://*.googleapis.com https://www.google.com${storageOrigin}${dev ? " ws:" : ""}`,
  `frame-src https://www.google.com https://maps.google.com https://*.firebaseapp.com${storageOrigin}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["firebase-admin", "sharp"],
  images: { qualities: [75] },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      { source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Cache-Control", value: "no-store" }] },
      { source: "/api/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
    ];
  },
};
export default config;
