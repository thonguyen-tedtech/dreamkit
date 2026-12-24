import path from "node:path";
import type { NextConfig } from "next";

const apiProxyOrigin = process.env.API_PROXY_URL ?? "http://localhost:18000";

// The admin is never framed and never needs camera/mic/location.
const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

const nextConfig: NextConfig = {
  output: "standalone",
  // Trace files from the monorepo root so the standalone bundle includes the
  // shared workspace package.
  outputFileTracingRoot: path.join(__dirname, "../.."),
  transpilePackages: ["@dreamkit/shared"],
  // The browser sends the admin session cookie through the same-origin rewrite.
  env: { NEXT_PUBLIC_API_URL: "" },
  trailingSlash: true,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: SECURITY_HEADERS,
      },
      {
        // Always fetch the latest service worker.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${apiProxyOrigin}/api/:path*`,
      },
    ];
  },
  images: {
    // Product images come from the API/S3 as-is; no optimizer needed in admin.
    unoptimized: true,
  },
};

export default nextConfig;
