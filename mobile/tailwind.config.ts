import type { Config } from "tailwindcss";
import base from "../tailwind.config";

/** Same look as the website; also scans the mobile screens. */
export default {
  ...base,
  content: ["./app/**/*.{ts,tsx}", "../app/**/*.{ts,tsx}", "../components/**/*.{ts,tsx}", "../lib/**/*.{ts,tsx}"],
} satisfies Config;
