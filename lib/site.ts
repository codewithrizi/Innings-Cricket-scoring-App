/** Public app details used on legal pages and the store listing. */
export const SITE = {
  name: "Innings",
  /** Canonical origin. Set NEXT_PUBLIC_SERVER_URL at BUILD time (it is inlined into the bundle). */
  url: (process.env.NEXT_PUBLIC_SERVER_URL || "https://innings-cricket-scoring-app.vercel.app").replace(/\/$/, ""),
  /** Set NEXT_PUBLIC_SUPPORT_EMAIL in Vercel; shown on the privacy policy and deletion pages. */
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "",
  developer: "codewithrizi dev",
  /** Footer credit */
  owner: "Made with ♥ by codewithrizi",
  updated: "4 November 2026",
};
