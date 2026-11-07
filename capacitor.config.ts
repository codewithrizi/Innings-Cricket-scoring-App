import type { CapacitorConfig } from "@capacitor/cli";

/**
 * The Android shell loads the live Vercel deployment (SSR, auth, server actions all work),
 * while `capacitor-www` ships a tiny branded fallback page bundled inside the APK.
 * Override the URL at build time with CAP_SERVER_URL (set as a GitHub Actions variable).
 */
const serverUrl = process.env.CAP_SERVER_URL || "https://innings-cricket-scoring-app.vercel.app";

/** CAP_BUNDLED=1 builds the app whose screens ship inside the APK (mobile/out) instead of loading the website. */
const bundled = process.env.CAP_BUNDLED === "1";

const config: CapacitorConfig = {
  appId: "com.codewithrizi.innings",
  appName: "Innings",
  webDir: bundled ? "mobile/out" : "capacitor-www",
  backgroundColor: "#006A4E",
  // Lets the server tell the app from a normal browser (website only allows invite links).
  appendUserAgent: "InningsApp",
  server: bundled
    ? { androidScheme: "https", hostname: "localhost", allowNavigation: [new URL(serverUrl).host] }
    : {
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
    // Bundled screens call the live server; native requests avoid browser cross-site limits
    CapacitorHttp: { enabled: bundled },
    AdMob: {
      // Innings AdMob App ID (public, ships inside the APK).
      appId: "ca-app-pub-3849983574472084~6047054006",
    },
  },
};

export default config;
