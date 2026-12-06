import { NextResponse } from "next/server";
import { prisma, hasDatabase } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { featureOn } from "@/lib/feature-flags";
import { CLUB_STAFF_SELECT } from "@/lib/club-roles";
import { canTournamentPoster } from "@/lib/access";
import { awardChips, tournamentAwards, type Award } from "@/lib/awards";
import type { MatchSetup, TeamSetup } from "@/lib/scoring-engine";

export const dynamic = "force-dynamic";

/** Player of the tournament, best batter and best bowler, ready for award posters (organiser only). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return NextResponse.json({ error: "Server is not ready." }, { status: 503 });
  if (!(await featureOn("awards"))) return NextResponse.json({ error: "Awards are switched off." }, { status: 403 });
  const t = await prisma.tournament.findUnique({ where: { id }, select: { id: true, title: true, seriesType: true, organizerId: true, club: { select: CLUB_STAFF_SELECT } } });
  if (!t) return NextResponse.json({ error: "Tournament not found." }, { status: 404 });
  const me = await getSessionUser();
  if (!me || !(await canTournamentPoster(me.id, t))) return NextResponse.json({ error: "Only the organiser can make award posters." }, { status: 403 });
  const rows = await prisma.liveMatch.findMany({ where: { tournamentId: id, status: "COMPLETED" }, select: { id: true, status: true, setup: true, events: true }, take: 400 });
  const aw = tournamentAwards(rows);
  const teams = new Map<string, TeamSetup>();
  for (const r of rows) {
    const s = r.setup as unknown as MatchSetup;
    for (const x of [s.teamA, s.teamB]) if (x?.name) teams.set(x.name, x);
  }
  const winners = [aw.player, aw.batter, aw.bowler].filter((x): x is Award => !!x);
  const uids = [...new Set(winners.map((w) => w.userId).filter((x): x is string => !!x))];
  const users = uids.length ? await prisma.user.findMany({ where: { id: { in: uids } }, select: { id: true, photoUrl: true, image: true, photoCutUrl: true } }) : [];
  const kind = t.seriesType ? "SERIES" : "TOURNAMENT";
  const season = (a: Award, focus: "all" | "bat" | "bowl") => {
    const c: [string, string][] = [];
    if (focus !== "bowl" && a.bat && a.bat.runs) c.push(["Runs", String(a.bat.runs)], ["Strike rate", a.bat.balls ? ((a.bat.runs * 100) / a.bat.balls).toFixed(0) : "0"]);
    if (focus !== "bat" && a.bowl && a.bowl.wickets) c.push(["Wickets", String(a.bowl.wickets)], ["Overs", a.bowl.overs]);
    if (focus === "bat" && a.bat) c.push(["Sixes", String(a.bat.sixes)], ["Fours", String(a.bat.fours)]);
    if (focus === "all") c.push(["Points", String(a.points)]);
    return c.slice(0, 4);
  };
  const make = (key: string, label: string, a: Award, kicker: string, headline: string, focus: "all" | "bat" | "bowl") => {
    const tm = teams.get(a.team);
    const u = users.find((x) => x.id === a.userId);
    return {
      id: key,
      label,
      kicker,
      headline,
      name: a.name,
      team: a.team,
      teamShort: tm?.shortName ?? a.team.slice(0, 3).toUpperCase(),
      color: tm?.color || "#0b6b4e",
      teamLogo: tm?.logoUrl ?? null,
      photo: u ? u.photoUrl ?? u.image ?? null : null,
      cut: u?.photoCutUrl ?? null,
      stats: season(a, focus).length ? season(a, focus) : awardChips(a, focus),
      event: t.title,
      note: a.line,
    };
  };
  const entries = [
    aw.player && make("player", "Player", aw.player, "PLAYER OF THE", kind, "all"),
    aw.batter && make("batter", "Best batter", aw.batter, `${kind} BEST`, "BATTER", "bat"),
    aw.bowler && make("bowler", "Best bowler", aw.bowler, `${kind} BEST`, "BOWLER", "bowl"),
  ].filter(Boolean);
  return NextResponse.json({ title: t.title, matches: aw.matches, entries });
}
