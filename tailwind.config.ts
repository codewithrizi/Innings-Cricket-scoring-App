import type { Config } from "tailwindcss";

/**
 * "Floodlit night match" palette.
 * Base is stadium-night indigo, not black. Every ball type owns a colour that
 * becomes the scoring accent: tennis = optic, hard = cherry, tape = tape, puff = puff.
 */
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // App chrome (headers, score band) — deep navy; content sits on a light canvas
        // Theme colours come from CSS variables (lib/themes.ts) so users can switch the look
        navy: { DEFAULT: "rgb(var(--c-navy) / <alpha-value>)", 2: "rgb(var(--c-navy-2) / <alpha-value>)", 3: "rgb(var(--c-navy-3) / <alpha-value>)", line: "rgb(var(--c-navy-line) / <alpha-value>)" },
        mint: { DEFAULT: "rgb(var(--c-mint) / <alpha-value>)", soft: "#A8F3DF" }, // live score numerals on the app bar
        canvas: "rgb(var(--c-canvas) / <alpha-value>)",
        ink: { DEFAULT: "#111827", 2: "#374151" },
        link: "rgb(var(--c-link) / <alpha-value>)",
        oled: "rgb(var(--c-navy) / <alpha-value>)",
        panel: "#FFFFFF",
        steel: { 100: "#111827", 300: "#374151", 500: "#6B7280", 700: "#9CA3AF" },
        pitch: { DEFAULT: "rgb(var(--c-pitch) / <alpha-value>)", glow: "rgb(var(--c-pitch-glow) / <alpha-value>)", deep: "rgb(var(--c-pitch-deep) / <alpha-value>)" }, // primary buttons / success
        amberx: { DEFAULT: "rgb(var(--c-amber) / <alpha-value>)", soft: "#A86B00" }, // gold / highlight
        leather: { DEFAULT: "#C81E3A", soft: "#E2364F" }, // cherry
        optic: { DEFAULT: "#C4E01C", soft: "#6E8000" },
        tape: { DEFAULT: "#1A6FE0", soft: "#1A6FE0" },
        puff: { DEFAULT: "#E0479E", soft: "#B4307C" },
        accent: { DEFAULT: "rgb(var(--accent) / <alpha-value>)", ink: "rgb(var(--accent-ink) / <alpha-value>)" },
      },
      fontFamily: {
        sans: ["Manrope Variable", "Manrope", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
        display: ["Barlow Condensed", "Arial Narrow", "sans-serif"],
      },
      boxShadow: {
        metal: "0 1px 2px rgba(16,24,40,0.06), 0 1px 3px rgba(16,24,40,0.05)",
        key: "0 1px 0 rgba(16,24,40,0.08), 0 2px 6px -2px rgba(16,24,40,0.12)",
        pill: "0 8px 20px -6px rgba(18,161,80,0.55), inset 0 1px 0 rgba(255,255,255,0.35)",
        glow: "0 0 0 1px rgb(var(--accent) / 0.35), 0 12px 36px -12px rgb(var(--accent) / 0.55)",
      },
      keyframes: {
        livepulse: { "0%,100%": { opacity: "1", transform: "scale(1)" }, "50%": { opacity: "0.35", transform: "scale(1.6)" } },
        pop: { "0%": { transform: "scale(0.6)", opacity: "0" }, "100%": { transform: "scale(1)", opacity: "1" } },
        bump: { "0%": { transform: "scale(1)" }, "40%": { transform: "scale(1.08)" }, "100%": { transform: "scale(1)" } },
      },
      animation: { livepulse: "livepulse 1.6s ease-in-out infinite", pop: "pop 180ms ease-out", bump: "bump 260ms ease-out" },
    },
  },
  plugins: [],
} satisfies Config;
