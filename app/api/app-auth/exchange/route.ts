import { NextResponse } from "next/server";
import { prisma, hasDatabase } from "@/lib/prisma";
import { makeSessionToken, readTicket, safeNext, sessionCookieName } from "@/lib/app-auth";
import { publicOrigin } from "@/lib/origin";

export const dynamic = "force-dynamic";

const MAX_AGE = 60 * 60 * 24 * 60; // matches auth.ts session maxAge

/** Inside the app WebView: swap the ticket (+ verifier only the app knows) for a session. */
export async function POST(req: Request) {
  const form = await req.formData();
  const t = String(form.get("t") ?? "");
  const v = String(form.get("v") ?? "");
  const next = safeNext(String(form.get("next") ?? ""));
  const url = new URL(req.url);
  // Not url.origin: self-hosted that is http://0.0.0.0:3000 (see lib/origin.ts).
  const origin = publicOrigin(req);
  const back = (path: string) => NextResponse.redirect(new URL(path, origin), 303);

  const uid = hasDatabase ? await readTicket(t, v) : null;
  if (!uid) return back("/login?error=app");
  const user = await prisma.user.findUnique({ where: { id: uid }, select: { id: true, name: true, email: true, image: true } });
  if (!user) return back("/login?error=app");

  const secure = url.protocol === "https:" || req.headers.get("x-forwarded-proto") === "https" || origin.startsWith("https:");
  const name = sessionCookieName(secure);
  const res = back(next);
  res.cookies.set(name, await makeSessionToken(user, name, MAX_AGE), {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: MAX_AGE,
  });
  return res;
}
