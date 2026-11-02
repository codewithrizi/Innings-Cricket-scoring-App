import { createHash } from "node:crypto";
import { encode, decode } from "next-auth/jwt";
import { authSecret } from "@/auth";

/**
 * Google sign-in for the Android app.
 *
 * Google refuses to show its sign-in page inside an app WebView, so the app opens the
 * login in a Chrome tab instead. When Google is done, that tab holds a session but the
 * app does not. We hand it over with a short-lived ticket:
 *
 *   app  ── start?c=<challenge> ──▶ Chrome tab ── Google ──▶ finish
 *   finish ── innings://auth?t=<ticket> ──▶ app ── exchange?t&v=<verifier> ──▶ session cookie
 *
 * The ticket is bound to a challenge (SHA-256 of a random verifier that never leaves the
 * app), so a ticket caught by anyone else is useless without the verifier.
 */

export const APP_SCHEME = "innings";
export const APP_PACKAGE = "com.codewithrizi.innings";
export const CHALLENGE_COOKIE = "innings-app-challenge";
const TICKET_SALT = "innings-app-ticket";
const TICKET_TTL = 180; // seconds

export function challengeOf(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

export function validChallenge(c: string | null | undefined): c is string {
  return !!c && /^[A-Za-z0-9_-]{43}$/.test(c);
}

export async function makeTicket(uid: string, challenge: string): Promise<string> {
  if (!authSecret) throw new Error("AUTH_SECRET missing");
  return encode({ token: { uid, c: challenge }, secret: authSecret, salt: TICKET_SALT, maxAge: TICKET_TTL });
}

export async function readTicket(ticket: string, verifier: string): Promise<string | null> {
  if (!authSecret || !ticket || !verifier) return null;
  const data = await decode<{ uid?: string; c?: string }>({ token: ticket, secret: authSecret, salt: TICKET_SALT }).catch(() => null);
  if (!data?.uid || !data.c) return null;
  if (challengeOf(verifier) !== data.c) return null;
  return data.uid;
}

export function sessionCookieName(secure: boolean): string {
  return `${secure ? "__Secure-" : ""}authjs.session-token`;
}

export async function makeSessionToken(
  user: { id: string; name: string | null; email: string | null; image: string | null },
  cookieName: string,
  maxAge: number,
): Promise<string> {
  if (!authSecret) throw new Error("AUTH_SECRET missing");
  return encode({
    token: { sub: user.id, uid: user.id, name: user.name, email: user.email, picture: user.image },
    secret: authSecret,
    salt: cookieName,
    maxAge,
  });
}

export function safeNext(next?: string | null): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}
