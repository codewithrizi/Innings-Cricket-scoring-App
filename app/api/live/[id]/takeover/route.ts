import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { prisma, hasDatabase } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { canScoreFixture } from "@/lib/scoring-access";
import { isTournamentAdmin } from "@/lib/tournament-admin";
import { unrateLiveMatch } from "@/lib/match-undo";

export const dynamic = "force-dynamic";

const sha = (v: string) => createHash("sha256").update(v).digest("hex");

interface Body {
  /** New secret for the phone that will score */
  newKey?: string;
  /** This phone's earlier key for the match, if it scored before (lets it take scoring back) */
  myKey?: string;
  /** Only report whether `myKey` is the current scorer — changes nothing */
  checkOnly?: boolean;
}

/**
 * Move scoring to this phone, inside the app (no links):
 *  - a phone that scored this match before can always take it back;
 *  - tournament match: admin, captains and players with scoring access, any time;
 *  - quick match: at the innings break, the other team can score the 2nd innings on their phone.
 * The previous phone stops scoring straight away.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return NextResponse.json({ error: "Database not connected" }, { status: 503 });
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const m = await prisma.liveMatch.findUnique({
    where: { id },
    select: { setup: true, events: true, status: true, scorerKeyHash: true, scorerHistory: true, fixtureId: true, tournamentId: true },
  });
  if (!m) return NextResponse.json({ error: "This match isn't online yet. The scoring phone needs internet." }, { status: 404 });

  const myHash = typeof body.myKey === "string" && body.myKey.length >= 16 ? sha(body.myKey) : null;
  if (body.checkOnly) return NextResponse.json({ isScorer: myHash === m.scorerKeyHash, status: m.status });

  if (typeof body.newKey !== "string" || body.newKey.length < 16) return NextResponse.json({ error: "Missing key" }, { status: 400 });
  const user = await getSessionUser();
  // A finished match can only be reopened by the tournament admin or club owner (to correct it).
  const admin = !!m.tournamentId && (await isTournamentAdmin(user?.id, m.tournamentId));
  if (m.status === "COMPLETED" && !admin) return NextResponse.json({ error: "This match is already finished. Only the tournament admin or club owner can correct it." }, { status: 409 });
  if (m.status === "RESET") return NextResponse.json({ error: "This match was reset by the admin." }, { status: 409 });
  let allowed = admin || (!!myHash && (myHash === m.scorerKeyHash || m.scorerHistory.includes(myHash)));
  let reason = "";
  if (!allowed && m.fixtureId) {
    const fx = await prisma.match.findUnique({ where: { id: m.fixtureId }, select: { tournamentId: true, homeTeamId: true, awayTeamId: true } });
    allowed = !!fx && (await canScoreFixture(user?.id, fx));
    reason = user ? "You don't have scoring access for this match. Ask your captain." : "Sign in to score this match.";
  } else if (!allowed) {
    allowed = m.status === "INNINGS_BREAK";
    reason = "You can take over scoring at the innings break.";
  }
  if (!allowed) return NextResponse.json({ error: reason, signIn: !!m.fixtureId && !user }, { status: 403 });

  // Correcting a finished match: take its result out of ratings and stats; it is added back when finished again.
  if (m.status === "COMPLETED") await unrateLiveMatch(id);
  await prisma.liveMatch.update({
    where: { id },
    data: {
      scorerKeyHash: sha(body.newKey),
      scorerId: user?.id ?? null,
      scorerHistory: [...new Set([...m.scorerHistory, m.scorerKeyHash])].slice(-10),
    },
  });
  return NextResponse.json({ setup: m.setup, events: m.events, tournamentId: m.tournamentId, fixtureId: m.fixtureId });
}
