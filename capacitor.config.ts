import type { CapacitorConfig } from "@capacitor/cli";

/**
 * The Android shell loads the live Vercel deployment (SSR, auth, server actions all work),
 * while `capacitor-www` ships a tiny branded fallback page bundled inside the APK.
 * Override the URL at build time with CAP_SERVER_URL (set as a GitHub Actions variable).
 */
const serverUrl = process.env.CAP_SERVER_URL || "https://innings-cricket-scoring-app.vercel.app";

const config: CapacitorConfig = {
  appId: "com.codewithrizi.innings",
  appName: "Innings",
  webDir: "capacitor-www",
  backgroundColor: "#006A4E",
  // Lets the server tell the app from a normal browser (website only allows invite links).
  appendUserAgent: "InningsApp",
  server: {
    url: serverUrl,
    cleartext: false,
    androidScheme: "https",
    errorPath: "index.html",
  },
  android: {
    allowMixedContent: false,
    backgroundColor: "#006A4E",
  },
  plugins: {
    SplashScreen: {
      // Covers the page while it loads; the web splash hides it as soon as it can draw.
      launchShowDuration: 4000,
      launchAutoHide: true,
      launchFadeOutDuration: 150,
      backgroundColor: "#006A4E",
      showSpinner: false,
      androidScaleType: "CENTER_INSIDE",
    },
    AdMob: {
      // Google's official sample App ID. Replace with your own before publishing to Play.
      appId: "ca-app-pub-3940256099942544~3347511713",
    },
  },
};

export default config;
