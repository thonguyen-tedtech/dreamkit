import path from "node:path";
import type { NextConfig } from "next";

/**
 * When building for GitHub Pages (project site served at
 * `https://<user>.github.io/<repo>/`) we need a base path/asset prefix and a
 * fully static export. The `GITHUB_PAGES` env var is set by the deploy workflow
 * so local dev keeps serving from `/` with normal behaviour.
 */
const isGithubPages = process.env.GITHUB_PAGES === "true";
const repository = "dreamkit";
const apiProxyOrigin = process.env.API_PROXY_URL ?? "http://localhost:18000";

const nextConfig: NextConfig = {
  ...(isGithubPages ? { output: "export" as const } : { output: "standalone" }),
  // Trace files from the monorepo root so the standalone bundle includes the
  // shared workspace package.
  outputFileTracingRoot: path.join(__dirname, "../.."),
  transpilePackages: ["@dreamkit/shared"],
  trailingSlash: true,
  poweredByHeader: false,
  basePath: isGithubPages ? `/${repository}` : undefined,
  assetPrefix: isGithubPages ? `/${repository}/` : undefined,
  async headers() {
    // Not applied to a static export (GitHub Pages ignores them).
    if (isGithubPages) {
      return [];
    }
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
  async rewrites() {
    if (isGithubPages) {
      return [];
    }

    return [
      {
        source: "/api/:path*",
        destination: `${apiProxyOrigin}/api/:path*`,
      },
    ];
  },
  images: {
    // Custom loader maps each requested width to the nearest pre-generated
    // file in public/images; it needs no live optimizer, so it works the same
    // whether this builds as a static export or a standalone server.
    loader: "custom",
    loaderFile: "./lib/image-loader.ts",
  },
};

export default nextConfig;
