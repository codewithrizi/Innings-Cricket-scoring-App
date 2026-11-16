import { NextResponse } from "next/server";
import { prisma, hasDatabase } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Liveness + readiness probe for the container (Docker HEALTHCHECK / Coolify).
 * `?db=1` also round-trips the database, which is what you want in a uptime monitor.
 */
export async function GET(req: Request) {
  const checkDb = new URL(req.url).searchParams.get("db") === "1";
  if (!checkDb || !hasDatabase) return NextResponse.json({ ok: true, db: hasDatabase }, { headers: { "Cache-Control": "no-store" } });
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true, db: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false, db: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
