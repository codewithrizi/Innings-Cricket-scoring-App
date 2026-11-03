import { NextResponse, type NextRequest } from "next/server";

/**
 * Innings is used in the Android app. On the website only invite links work
 * (join a team, join a squad, captain invite) plus sign-in and legal pages;
 * everything else shows "Get the app".
 *
 * The app's WebView adds "InningsApp" to its user agent (capacitor.config.ts).
 * Older APKs without it set the `innings-app` cookie from /get-app on first open.
 */
const WEB_ALLOWED = [/^\/get-app$/, /^\/login$/, /^\/claim-team\//, /^\/join-player\//, /^\/join-squad\//, /^\/privacy$/, /^\/terms$/, /^\/delete-account$/, /^\/account\/delete$/, /^\/account\/profile$/, /^\/overlay\//];

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const inApp = (req.headers.get("user-agent") ?? "").includes("InningsApp") || req.cookies.get("innings-app")?.value === "1";
  if (inApp || WEB_ALLOWED.some((r) => r.test(pathname))) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = "/get-app";
  url.search = "";
  url.searchParams.set("next", pathname + search);
  return NextResponse.redirect(url, 307);
}

export const config = {
  // Pages only: skip API routes, Next assets, files with an extension and .well-known.
  matcher: ["/((?!api/|_next/|\\.well-known/|.*\\.[a-zA-Z0-9]+$).*)"],
};
