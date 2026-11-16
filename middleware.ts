import { NextResponse, type NextRequest } from "next/server";
import { publicOrigin } from "@/lib/origin";

/**
 * Innings is used in the Android app. On the website only invite links work
 * (join a team, join a squad, captain invite) plus sign-in and legal pages;
 * everything else shows "Get the app".
 *
 * The app's WebView adds "InningsApp" to its user agent (capacitor.config.ts).
 * Older APKs without it set the `innings-app` cookie from /get-app on first open.
 */
const WEB_ALLOWED = [/^\/get-app$/, /^\/moved$/, /^\/login$/, /^\/claim-team\//, /^\/join-player\//, /^\/join-squad\//, /^\/privacy$/, /^\/terms$/, /^\/delete-account$/, /^\/account\/delete$/, /^\/account\/profile$/, /^\/overlay\//];

/**
 * Set MOVED_TO_URL **only on the retired deployment** (the old Vercel project).
 * Phones still running an APK that was built against the old URL then land on
 * /moved and are told to update, instead of writing to a database nobody reads.
 * The live server must never have this set.
 */
const MOVED_TO_URL = process.env.MOVED_TO_URL;

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (MOVED_TO_URL && pathname !== "/moved") {
    const url = req.nextUrl.clone();
    url.pathname = "/moved";
    url.search = "";
    return NextResponse.rewrite(url);
  }
  const inApp = (req.headers.get("user-agent") ?? "").includes("InningsApp") || req.cookies.get("innings-app")?.value === "1";
  if (inApp || WEB_ALLOWED.some((r) => r.test(pathname))) return NextResponse.next();
  // Built on the public origin, not req.nextUrl: self-hosted that host is 0.0.0.0:3000.
  const url = new URL("/get-app", publicOrigin(req));
  url.searchParams.set("next", pathname + search);
  return NextResponse.redirect(url, 307);
}

export const config = {
  // Pages only: skip API routes, Next assets, files with an extension and .well-known.
  matcher: ["/((?!api/|_next/|\\.well-known/|.*\\.[a-zA-Z0-9]+$).*)"],
};
