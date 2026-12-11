import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TransVista Africa",
    short_name: "TransVista",
    description: "Thoughtfully planned travel, starting in Ghana.",
    start_url: "/",
    display: "standalone",
    background_color: "#F7F2E8",
    theme_color: "#1B2A5E",
    icons: [
      { src: "/android-chrome-192.png", sizes: "192x192", type: "image/png" },
      { src: "/android-chrome-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
