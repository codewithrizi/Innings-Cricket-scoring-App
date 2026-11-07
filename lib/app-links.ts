/** True in the mobile app whose screens ship inside the APK (mobile/ build). */
export const BUNDLED = process.env.NEXT_PUBLIC_BUNDLED === "1";
const SERVER = (process.env.NEXT_PUBLIC_SERVER_URL || "https://innings-cricket-scoring-app.vercel.app").replace(/\/$/, "");

/** A website page: same path on the website, the live server inside the bundled app (until it moves in). */
export function site(path: string): string {
  return BUNDLED ? SERVER + path : path;
}

/** The list of matches: home inside the bundled app. */
export const MATCHES_HOME = BUNDLED ? "/" : "/matches";
