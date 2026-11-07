import path from "node:path";
import type { NextConfig } from "next";

/**
 * Innings mobile: the app's screens built into static files that ship inside the APK.
 * Shares lib/, components/ and hooks/ with the website; server actions are swapped for API calls.
 */
const root = path.resolve(__dirname, "..");

const config: NextConfig = {
  output: "export",
  reactStrictMode: true,
  images: { unoptimized: true },
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: true }, // checked by `tsc -p mobile` instead
  experimental: { externalDir: true },
  env: { NEXT_PUBLIC_BUNDLED: "1" },
  webpack(cfg) {
    cfg.resolve.alias = {
      ...cfg.resolve.alias,
      "@/app/quick-actions": path.join(__dirname, "shims/quick-actions.ts"),
      "@/app/stream-actions": path.join(__dirname, "shims/stream-actions.ts"),
    };
    cfg.resolve.modules = [path.join(root, "node_modules"), ...(cfg.resolve.modules ?? [])];
    return cfg;
  },
};

export default config;
