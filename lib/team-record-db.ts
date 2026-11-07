import { prisma } from "@/lib/prisma";
import { teamRecord, type FriendlyRow, type RecordEntry, type TeamRecord } from "@/lib/team-record";
import { replay, type MatchSetup, type ScoringEvent } from "@/lib/scoring-engine";
import { rivalsOf } from "@/lib/h2h";

/**
 * Quick / friendly matches this team played (scored on Innings outside a tournament),
 * matched by team name like the team ratings are.
 */
async function friendlyMatches(name: string): Promise<{ rows: FriendlyRow[] }> {
  const n = name.trim();
  if (!n) return { rows: [] };
  const list = await prisma.liveMatch.findMany({
    where: { tournamentId: null, status: "COMPLETED", OR: [{ teamAName: { equals: n, mode: "insensitive" } }, { teamBName: { equals: n, mode: "insensitive" } }] },
    orderBy: { updatedAt: "desc" },
    take: 200,
    select: { id: true, setup: true, events: true, updatedAt: true, resultSummary: true },
  });
  const rows: FriendlyRow[] = [];
  for (const m of list) {
    try {
      const setup = m.setup as unknown as MatchSetup;
      const me = [setup.teamA, setup.teamB].find((t) => t.name.trim().toLowerCase() === n.toLowerCase());
      const opp = me === setup.teamA ? setup.teamB : setup.teamA;
      if (!me) continue;
      const st = replay(setup, m.events as unknown as ScoringEvent[]);
      const r = st.result;
      const result: FriendlyRow["result"] = !r || r.type === "NO_RESULT" ? "NR" : r.type === "TIE" ? "T" : r.winnerTeamId === me.id ? "W" : "L";
      rows.push({ id: m.id, vs: opp.name, result, summary: m.resultSummary ?? r?.summary ?? "", at: m.updatedAt.toISOString() });
    } catch {
      /* skip a match that can't be read */
    }
  }
  return { rows };
}

/** Record of a standalone team (Team ID) over all its tournament and series entries. */
export async function getTeamRecord(teamId: string, teamName?: string): Promise<TeamRecord> {
  const [rec, fr, rivals] = await Promise.all([
    tournamentRecord(teamId),
    teamName ? friendlyMatches(teamName).catch(() => ({ rows: [] as FriendlyRow[] })) : { rows: [] as FriendlyRow[] },
    teamName ? rivalsOf(teamName).catch(() => []) : [],
  ]);
  if (rivals.length) rec.rivals = rivals;
  if (!fr.rows.length) return rec;
  const won = fr.rows.filter((x) => x.result === "W").length;
  const lost = fr.rows.filter((x) => x.result === "L").length;
  const m = rec.matches;
  m.played += fr.rows.length;
  m.won += won;
  m.lost += lost;
  m.tied += fr.rows.filter((x) => x.result === "T").length;
  m.noResult += fr.rows.filter((x) => x.result === "NR").length;
  const decided = m.played - m.noResult;
  m.winPct = decided > 0 ? Math.round((m.won / decided) * 1000) / 10 : null;
  rec.friendly = { played: fr.rows.length, won, lost, recent: fr.rows.slice(0, 5) };
  return rec;
}

async function tournamentRecord(teamId: string): Promise<TeamRecord> {
  const entries = await prisma.tournamentTeam.findMany({
    where: { teamId, registrationStatus: "APPROVED" },
    select: { id: true, tournament: { select: { id: true, title: true, status: true, seriesType: true, seriesLength: true, createdAt: true } } },
    take: 100,
  });
  if (entries.length === 0) return teamRecord([]);
  const tIds = [...new Set(entries.map((e) => e.tournament.id))];
  const [matches, teams] = await Promise.all([
    prisma.match.findMany({ where: { tournamentId: { in: tIds } }, select: { tournamentId: true, stage: true, status: true, resultType: true, winnerTeamId: true, homeTeamId: true, awayTeamId: true } }),
    prisma.tournamentTeam.findMany({ where: { tournamentId: { in: tIds }, registrationStatus: "APPROVED" }, orderBy: { seed: "asc" }, select: { id: true, name: true, tournamentId: true } }),
  ]);
  const rows: RecordEntry[] = entries.map((e) => ({
    entryId: e.id,
    tournament: e.tournament,
    teams: teams.filter((t) => t.tournamentId === e.tournament.id).map((t) => ({ id: t.id, name: t.name })),
    matches: matches.filter((m) => m.tournamentId === e.tournament.id),
  }));
  return teamRecord(rows);
}
