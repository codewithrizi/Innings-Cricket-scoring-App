import { NextResponse } from "next/server";
import { getLiveFeed, getUpcoming, myTournamentIds } from "@/lib/feed";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Live, recent and upcoming matches for the native app's Matches tab. */
export async function GET() {
  const user = await getSessionUser();
  const mine = user ? await myTournamentIds(user.id) : [];
  const [groups, upcoming] = await Promise.all([getLiveFeed({ completedHours: 72, take: 60, myTournamentIds: mine }), getUpcoming({ take: 30, myTournamentIds: mine }).catch(() => [])]);
  return NextResponse.json({ groups, upcoming }, { headers: { "Cache-Control": "no-store" } });
}
