import { NextResponse } from "next/server";
import { hasDatabase } from "@/lib/prisma";
import { headToHead } from "@/lib/h2h";

export const dynamic = "force-dynamic";

/** Head-to-head record of two teams: /api/h2h?a=Team%20A&b=Team%20B */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const a = (q.get("a") ?? "").slice(0, 80), b = (q.get("b") ?? "").slice(0, 80);
  if (!hasDatabase || a.trim().length < 2 || b.trim().length < 2) return NextResponse.json(null);
  try {
    return NextResponse.json(await headToHead(a, b), { headers: { "Cache-Control": "public, max-age=60" } });
  } catch {
    return NextResponse.json(null);
  }
}
