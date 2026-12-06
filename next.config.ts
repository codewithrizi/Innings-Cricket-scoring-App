import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: { unoptimized: true },
  // Self-hosting (Docker on the VPS): emit .next/standalone with a bundled
  // node server. Vercel ignores this, so the same config works on both.
  output: process.env.NEXT_OUTPUT_STANDALONE === "1" ? "standalone" : undefined,
  // Prisma's query engine is loaded at runtime, so tracing can miss it.
  outputFileTracingIncludes: { "/**": ["./node_modules/.prisma/client/**"] },
  experimental: {
    serverActions: { bodySizeLimit: "24mb" }, // a 30-player team form carries every 1080px photo in one request
    // Keep pages you just visited in the in-app cache so switching tabs is instant;
    // live sections still refresh themselves in the background.
    staleTimes: { dynamic: 60, static: 300 },
  },
  eslint: { ignoreDuringBuilds: true },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
