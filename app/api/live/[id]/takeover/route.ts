import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { prisma, hasDatabase } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { canScoreFixture } from "@/lib/scoring-access";

export const dynamic = "force-dynamic";

const sha = (v: string) => createHash("sha256").update(v).digest("hex");

interface Body {
  /** New secret for the phone taking over */
  newKey: string;
  /** Current scorer's secret, from a handover link (optional for tournament scorers) */
  handoverKey?: string;
  /** Only checks whether `handoverKey` is still the live scorer — changes nothing */
  checkOnly?: boolean;
}

/**
 * Move scoring to another phone. Allowed with the current scorer's handover link,
 * or for a tournament fixture by anyone who can score it (admin, captains, scorers).
 * The old phone's key stops working straight away.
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
    select: { id: true, setup: true, events: true, status: true, scorerKeyHash: true, tournamentId: true, fixtureId: true, title: true },
  });
  if (!m) return NextResponse.json({ error: "This match isn't live yet. The scorer's phone needs internet once." }, { status: 404 });

  const viaLink = typeof body.handoverKey === "string" && body.handoverKey.length >= 16 && sha(body.handoverKey) === m.scorerKeyHash;
  if (body.checkOnly) return NextResponse.json({ isScorer: viaLink });

  if (typeof body.newKey !== "string" || body.newKey.length < 16) return NextResponse.json({ error: "Missing key" }, { status: 400 });
  if (m.status === "COMPLETED") return NextResponse.json({ error: "This match is already finished." }, { status: 409 });

  const user = await getSessionUser();
  let allowed = viaLink;
  if (!allowed && m.fixtureId) {
    const fx = await prisma.match.findUnique({ where: { id: m.fixtureId }, select: { tournamentId: true, homeTeamId: true, awayTeamId: true } });
    allowed = !!fx && (await canScoreFixture(user?.id, fx));
  }
  if (!allowed) {
    return NextResponse.json(
      { error: m.fixtureId ? (user ? "You don't have scoring access for this match. Ask your captain." : "Sign in to take over scoring.") : "Ask the scorer to send you the handover link." },
      { status: user || !m.fixtureId ? 403 : 401 },
    );
  }

  await prisma.liveMatch.update({ where: { id }, data: { scorerKeyHash: sha(body.newKey), scorerId: user?.id ?? null } });
  return NextResponse.json({ setup: m.setup, events: m.events, tournamentId: m.tournamentId, fixtureId: m.fixtureId });
}
