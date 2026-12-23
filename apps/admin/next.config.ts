import path from "node:path";
import type { NextConfig } from "next";

const apiProxyOrigin = process.env.API_PROXY_URL ?? "http://localhost:18000";

const nextConfig: NextConfig = {
  output: "standalone",
  // Trace files from the monorepo root so the standalone bundle includes the
  // shared workspace package.
  outputFileTracingRoot: path.join(__dirname, "../.."),
  transpilePackages: ["@dreamkit/shared"],
  trailingSlash: true,
  async headers() {
    return [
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
