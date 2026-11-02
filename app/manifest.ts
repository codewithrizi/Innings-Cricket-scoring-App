import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Innings — Cricket Scoring",
    short_name: "Innings",
    description: "Broadcast-standard cricket scoring and tournament management.",
    start_url: "/",
    display: "standalone",
    background_color: "#006A4E",
    theme_color: "#006A4E",
    orientation: "portrait",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
