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
        oled: "#0A0F24", // stadium night
        panel: "#141B3D", // stand shadow
        steel: { 100: "#EEF1FF", 300: "#C2C8EA", 500: "#8C95C4", 700: "#3E4677" },
        pitch: { DEFAULT: "#2BD47D", glow: "#6CF0A8", deep: "#0E6B43" }, // fresh turf
        amberx: { DEFAULT: "#FFC23D", soft: "#FFDB85" }, // floodlight gold
        leather: { DEFAULT: "#C81E3A", soft: "#E2364F" }, // cherry leather
        optic: { DEFAULT: "#D7F52A", soft: "#ECFF8A" }, // tennis ball
        tape: { DEFAULT: "#3BA3FF", soft: "#8CCBFF" }, // electrical tape
        puff: { DEFAULT: "#FF7AC6", soft: "#FFB3DE" }, // foam puff ball
        accent: { DEFAULT: "rgb(var(--accent) / <alpha-value>)", ink: "rgb(var(--accent-ink) / <alpha-value>)" },
      },
      fontFamily: {
        sans: ["Manrope Variable", "Manrope", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
        display: ["Barlow Condensed", "Arial Narrow", "sans-serif"],
      },
      boxShadow: {
        metal: "inset 0 1px 0 rgba(255,255,255,0.07), 0 18px 40px -22px rgba(3,6,24,0.95)",
        key: "inset 0 1px 0 rgba(255,255,255,0.12), 0 3px 0 rgba(3,6,24,0.7)",
        pill: "0 10px 28px -8px rgba(43,212,125,0.6), inset 0 1px 0 rgba(255,255,255,0.4)",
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
