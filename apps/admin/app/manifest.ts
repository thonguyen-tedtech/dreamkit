import type { MetadataRoute } from "next";

/** Lets admins install the dashboard as an app (required for push on iOS). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Dreamkit Admin",
    short_name: "DK Admin",
    description: "Quản trị đơn hàng, liên hệ và sản phẩm Dreamkit.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f7f4ec",
    theme_color: "#173a2b",
    lang: "vi",
    icons: [
      { src: "/images/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
      { src: "/images/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/images/android-chrome-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
