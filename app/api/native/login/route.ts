import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma, hasDatabase } from "@/lib/prisma";
import { cleanPersonName } from "@/auth";
import { makeSessionToken, sessionCookieName } from "@/lib/app-auth";
import { normalizePhone } from "@/lib/tokens";

export const dynamic = "force-dynamic";

/** Same lifetime as website sessions (auth.ts) */
const MAX_AGE = 60 * 60 * 24 * 60;

interface GoogleClaims {
  aud?: string;
  iss?: string;
  sub?: string;
  email?: string;
  email_verified?: string | boolean;
  name?: string;
  given_name?: string;
  family_name?: string;
  picture?: string;
  exp?: string;
}

/** Google's own check of an ID token from the Android sign-in sheet. */
async function verifyGoogle(idToken: string): Promise<GoogleClaims | null> {
  try {
    const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const c = (await r.json()) as GoogleClaims;
    const audiences = [process.env.AUTH_GOOGLE_ID, process.env.GOOGLE_ANDROID_WEB_CLIENT_ID].filter(Boolean);
    if (!c.sub || !c.aud || !audiences.includes(c.aud)) return null;
    if (c.iss !== "accounts.google.com" && c.iss !== "https://accounts.google.com") return null;
    if (c.exp && Number(c.exp) * 1000 < Date.now()) return null;
    return c;
  } catch {
    return null;
  }
}

/** Find the Innings account for this Google login, the same way the website does (link by email, else create). */
async function userForGoogle(c: GoogleClaims) {
  const select = { id: true, name: true, email: true, image: true } as const;
  const linked = await prisma.account.findUnique({ where: { provider_providerAccountId: { provider: "google", providerAccountId: c.sub! } }, select: { user: { select } } });
  if (linked) return linked.user;
  const verified = c.email_verified === true || c.email_verified === "true";
  let user = verified && c.email ? await prisma.user.findUnique({ where: { email: c.email }, select }) : null;
  if (!user) {
    user = await prisma.user.create({
      data: { name: cleanPersonName(c.given_name, c.family_name, c.name), email: verified ? c.email ?? null : null, emailVerified: verified ? new Date() : null, image: c.picture ?? null },
      select,
    });
    const { ensurePlayerCode } = await import("@/lib/profile");
    await ensurePlayerCode(user.id).catch(() => undefined);
  }
  await prisma.account.create({ data: { userId: user.id, type: "oidc", provider: "google", providerAccountId: c.sub! } }).catch(() => undefined);
  return user;
}

/**
 * Sign-in for the native Android app: Google (ID token from the Android account sheet) or phone + password.
 * Returns a normal website session token; the app sends it back as a cookie on every request,
 * so every existing server route knows who the user is.
 */
export async function POST(req: Request) {
  if (!hasDatabase) return NextResponse.json({ error: "Server is not ready." }, { status: 503 });
  let body: { idToken?: unknown; phone?: unknown; password?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }

  let user: { id: string; name: string | null; email: string | null; image: string | null } | null = null;
  if (typeof body.idToken === "string" && body.idToken.length > 20) {
    const c = await verifyGoogle(body.idToken);
    if (!c) return NextResponse.json({ error: "Google sign-in failed. Try again." }, { status: 401 });
    user = await userForGoogle(c);
  } else if (typeof body.phone === "string" && typeof body.password === "string") {
    const phone = normalizePhone(body.phone);
    const u = phone ? await prisma.user.findUnique({ where: { phone }, select: { id: true, name: true, email: true, image: true, passwordHash: true } }) : null;
    if (!u?.passwordHash || !(await bcrypt.compare(body.password.slice(0, 128), u.passwordHash))) {
      return NextResponse.json({ error: "Wrong phone number or password." }, { status: 401 });
    }
    user = { id: u.id, name: u.name, email: u.email, image: u.image };
  } else {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }

  const secure = (req.headers.get("x-forwarded-proto") ?? new URL(req.url).protocol.replace(":", "")) === "https";
  const cookie = sessionCookieName(secure);
  const token = await makeSessionToken(user, cookie, MAX_AGE);
  return NextResponse.json({ cookie, token, user: { id: user.id, name: user.name, image: user.image } }, { headers: { "Cache-Control": "no-store" } });
}
