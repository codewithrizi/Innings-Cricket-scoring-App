import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { canTournamentPoster } from "@/lib/access";
import { CLUB_STAFF_SELECT } from "@/lib/club-roles";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import AwardsStudio, { type AwardsEntry } from "@/components/AwardsStudio";
import { awardChips, tournamentAwards, type Award } from "@/lib/awards";
import { prisma } from "@/lib/prisma";
import { hasDatabase } from "@/lib/session";
import { featureOn } from "@/lib/feature-flags";
import type { MatchSetup, TeamSetup } from "@/lib/scoring-engine";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tournament awards" };

export default async function AwardsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return <DbNotice />;
  if (!(await featureOn("awards"))) notFound();
  const t = await prisma.tournament.findUnique({ where: { id }, select: { id: true, title: true, seriesType: true, organizerId: true, club: { select: CLUB_STAFF_SELECT } } });
  if (!t) notFound();
  const me = await getSessionUser();
  if (!me) redirect(`/login?next=/leagues/${id}/awards`);
  if (!(await canTournamentPoster(me.id, t))) redirect(`/leagues/${id}`);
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
  const slug = t.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 30);

  const make = (a: Award, kicker: string, headline: string, focus: "all" | "bat" | "bowl"): AwardsEntry["input"] => {
    const tm = teams.get(a.team);
    const u = users.find((x) => x.id === a.userId);
    const chips = awardChips(a, focus);
    return {
      kicker,
      headline,
      name: a.name,
      team: a.team,
      teamShort: tm?.shortName ?? a.team.slice(0, 3).toUpperCase(),
      color: tm?.color || "#0b6b4e",
      teamLogo: tm?.logoUrl ?? null,
      photo: u ? (u.photoUrl ?? u.image ?? null) : null,
      cut: u?.photoCutUrl ?? null,
      stats: chips,
      event: t.title,
      note: a.line,
      fileName: `${slug}-${headline.toLowerCase().replace(/\s+/g, "-")}`,
    };
  };
  // tournament totals in chips: use season numbers
  const season = (a: Award, focus: "all" | "bat" | "bowl") => {
    const c: [string, string][] = [];
    if (focus !== "bowl" && a.bat && a.bat.runs) c.push(["Runs", String(a.bat.runs)], ["Strike rate", a.bat.balls ? ((a.bat.runs * 100) / a.bat.balls).toFixed(0) : "0"]);
    if (focus !== "bat" && a.bowl && a.bowl.wickets) c.push(["Wickets", String(a.bowl.wickets)], ["Overs", a.bowl.overs]);
    if (focus === "bat" && a.bat) c.push(["Sixes", String(a.bat.sixes)], ["Fours", String(a.bat.fours)]);
    if (focus === "all") c.push(["Points", String(a.points)]);
    return c.slice(0, 4);
  };

  const entries: AwardsEntry[] = [];
  if (aw.player) entries.push({ id: "player", label: "Player", input: { ...make(aw.player, "PLAYER OF THE", kind, "all"), stats: season(aw.player, "all") } });
  if (aw.batter) entries.push({ id: "batter", label: "Best batter", input: { ...make(aw.batter, `${kind.toLowerCase() === "series" ? "SERIES" : "TOURNAMENT"} BEST`, "BATTER", "bat"), stats: season(aw.batter, "bat") } });
  if (aw.bowler) entries.push({ id: "bowler", label: "Best bowler", input: { ...make(aw.bowler, `${kind} BEST`, "BOWLER", "bowl"), stats: season(aw.bowler, "bowl") } });

  return (
    <div className="pb-10">
      <PageHeader title={`${t.seriesType ? "Series" : "Tournament"} awards`} subtitle={t.title} back={`/leagues/${id}`} />
      <div className="px-4 pt-4">
        {entries.length ? (
          <>
            <p className="mb-3 text-[13px] text-steel-500">
              From {aw.matches} finished match{aw.matches === 1 ? "" : "es"}. Awards update after every result.
            </p>
            <AwardsStudio entries={entries} />
          </>
        ) : (
          <p className="rounded-2xl bg-white p-6 text-center text-[15px] text-steel-700">Awards appear after the first match is finished.</p>
        )}
      </div>
    </div>
  );
}
