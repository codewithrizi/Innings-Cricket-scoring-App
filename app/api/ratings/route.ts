import { NextResponse } from "next/server";
import { hasDatabase } from "@/lib/prisma";
import { getPriors, teamKey } from "@/lib/team-ratings";

export const dynamic = "force-dynamic";

/** GET /api/ratings?teams=Lahore%20Tigers,Karachi%20Kings → track record per team name. */
export async function GET(req: Request) {
  const names = (new URL(req.url).searchParams.get("teams") ?? "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 10);
  if (!hasDatabase || names.length === 0) return NextResponse.json({});
  const priors = await getPriors(names);
  const byName: Record<string, unknown> = {};
  for (const n of names) byName[n] = priors[teamKey(n)] ?? { rating: 1500, played: 0, won: 0, lost: 0, tied: 0, rrFor: null, rrAgainst: null };
  return NextResponse.json(byName, { headers: { "Cache-Control": "public, max-age=60" } });
}
