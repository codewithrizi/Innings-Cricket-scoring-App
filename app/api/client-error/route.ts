import { NextResponse } from "next/server";
import { prisma, hasDatabase } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const recent = new Map<string, number>();

/** Crash reports from the app, so errors on real phones can be found and fixed. */
export async function POST(req: Request) {
  if (!hasDatabase) return NextResponse.json({ ok: false });
  let b: { message?: string; stack?: string; url?: string; buildId?: string };
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const message = String(b.message ?? "").slice(0, 500);
  if (!message) return NextResponse.json({ ok: false }, { status: 400 });
  // simple flood guard: same message at most once a minute per server instance
  const now = Date.now();
  if ((recent.get(message) ?? 0) > now - 60_000) return NextResponse.json({ ok: true });
  recent.set(message, now);
  if (recent.size > 200) recent.clear();
  const url = String(b.url ?? "").replace(/#.*$/, "").slice(0, 300); // never keep the #hash
  await prisma.clientError
    .create({ data: { message, stack: String(b.stack ?? "").slice(0, 4000) || null, url: url || null, userAgent: (req.headers.get("user-agent") ?? "").slice(0, 300) || null, buildId: String(b.buildId ?? "").slice(0, 60) || null } })
    .catch(() => undefined);
  return NextResponse.json({ ok: true });
}
