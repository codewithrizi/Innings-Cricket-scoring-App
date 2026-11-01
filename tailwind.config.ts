import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        oled: "#0A0D14",
        panel: "#111827",
        steel: { 100: "#E5E7EB", 300: "#C3C8D2", 500: "#8A93A3", 700: "#3A4252" },
        pitch: { DEFAULT: "#10B981", glow: "#34D399", deep: "#065F46" },
        amberx: { DEFAULT: "#F59E0B", soft: "#FCD34D" },
        leather: { DEFAULT: "#8B1E2E", soft: "#B4384A" },
      },
      fontFamily: {
        sans: ["-apple-system", "BlinkMacSystemFont", "SF Pro Display", "SF Pro Text", "Inter", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["SF Mono", "ui-monospace", "Menlo", "monospace"],
      },
      boxShadow: {
        metal: "inset 0 1px 0 rgba(255,255,255,0.08), inset 0 -1px 0 rgba(0,0,0,0.6), 0 10px 30px -12px rgba(0,0,0,0.8)",
        key: "inset 0 1px 0 rgba(255,255,255,0.10), 0 2px 0 rgba(0,0,0,0.6)",
        pill: "0 8px 24px -6px rgba(16,185,129,0.55), inset 0 1px 0 rgba(255,255,255,0.35)",
      },
      keyframes: {
        livepulse: { "0%,100%": { opacity: "1", transform: "scale(1)" }, "50%": { opacity: "0.35", transform: "scale(1.6)" } },
        pop: { "0%": { transform: "scale(0.6)", opacity: "0" }, "100%": { transform: "scale(1)", opacity: "1" } },
      },
      animation: { livepulse: "livepulse 1.6s ease-in-out infinite", pop: "pop 180ms ease-out" },
    },
  },
  plugins: [],
} satisfies Config;
