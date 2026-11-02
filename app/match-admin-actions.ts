"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { randomBytes } from "node:crypto";
import { auth } from "@/auth";
import { prisma, hasDatabase } from "@/lib/prisma";
import { isTournamentAdmin } from "@/lib/tournament-admin";
import { unrateLiveMatch } from "@/lib/match-undo";

export type AdminResult = { error?: string; ok?: string } | undefined;

async function adminFor(matchId: string) {
  const s = await auth();
  if (!s?.user?.id) redirect("/login");
  const m = await prisma.match.findUnique({ where: { id: matchId }, select: { id: true, tournamentId: true, status: true, nextMatchId: true, nextMatchSlot: true, winnerTeamId: true, homeTeamId: true, awayTeamId: true } });
  if (!m?.tournamentId || !(await isTournamentAdmin(s.user.id, m.tournamentId))) return null;
  return m;
}

/** Pakistan time (UTC+5) from a datetime-local value. */
function parseLocal(v: string): Date | null {
  if (!v) return null;
  const d = new Date(`${v}:00+05:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Edit date/time, ground, overs and (before the match starts) the two teams. */
export async function updateFixture(matchId: string, _: AdminResult, form: FormData): Promise<AdminResult> {
  if (!hasDatabase) return { error: "Database is not connected yet." };
  const m = await adminFor(matchId);
  if (!m) return { error: "Only the tournament admin or club owner can edit matches." };
  const live = await prisma.liveMatch.findUnique({ where: { fixtureId: matchId }, select: { id: true } });
  const started = !!live || m.status === "COMPLETED";
  const overs = Number(form.get("oversPerInnings"));
  const home = String(form.get("homeTeamId") ?? "") || null;
  const away = String(form.get("awayTeamId") ?? "") || null;
  if (!started && home && away && home === away) return { error: "Pick two different teams." };
  if (!started && (home || away)) {
    const ok = await prisma.tournamentTeam.count({ where: { tournamentId: m.tournamentId!, id: { in: [home, away].filter(Boolean) as string[] } } });
    if (ok !== [home, away].filter(Boolean).length) return { error: "Teams must be from this tournament." };
  }
  await prisma.match.update({
    where: { id: matchId },
    data: {
      scheduledAt: parseLocal(String(form.get("scheduledAt") ?? "")),
      venue: String(form.get("venue") ?? "").trim().slice(0, 80) || null,
      ...(!started && overs >= 1 && overs <= 50 ? { oversPerInnings: overs } : {}),
      ...(!started ? { homeTeamId: home, awayTeamId: away } : {}),
    },
  });
  revalidatePath(`/leagues/${m.tournamentId}`);
  return { ok: started ? "Saved. Teams and overs can't change once scoring has started; reset the match to change them." : "Match saved." };
}

/**
 * Reset a match back to "not started": removes the score, takes its result out of
 * the points table, team ratings and player career stats, and clears the knockout
 * slot it filled. The scoring phone is locked out.
 */
export async function resetFixture(matchId: string, _: AdminResult, form: FormData): Promise<AdminResult> {
  if (!hasDatabase) return { error: "Database is not connected yet." };
  if (String(form.get("confirm") ?? "").trim().toUpperCase() !== "RESET") return { error: "Type RESET to confirm." };
  const m = await adminFor(matchId);
  if (!m) return { error: "Only the tournament admin or club owner can reset matches." };

  const live = await prisma.liveMatch.findUnique({ where: { fixtureId: matchId }, select: { id: true } });
  if (live) await unrateLiveMatch(live.id);

  // Knockouts: take the winner back out of the next round (only if that match hasn't started)
  if (m.nextMatchId && m.winnerTeamId) {
    const next = await prisma.match.findUnique({ where: { id: m.nextMatchId }, select: { status: true, homeTeamId: true, awayTeamId: true } });
    const nextLive = await prisma.liveMatch.findUnique({ where: { fixtureId: m.nextMatchId }, select: { id: true } });
    if (next && !nextLive && next.status !== "COMPLETED") {
      await prisma.match.update({ where: { id: m.nextMatchId }, data: m.nextMatchSlot === "AWAY" ? { awayTeamId: next.awayTeamId === m.winnerTeamId ? null : next.awayTeamId } : { homeTeamId: next.homeTeamId === m.winnerTeamId ? null : next.homeTeamId } });
    }
  }

  await prisma.$transaction([
    ...(live
      ? [
          // Keep the row (so the old scoring phone gets locked out) but detach it from the tournament
          prisma.liveMatch.update({ where: { id: live.id }, data: { status: "RESET", fixtureId: null, tournamentId: null, scorerKeyHash: `reset:${randomBytes(16).toString("hex")}`, scorerHistory: [] } }),
        ]
      : []),
    prisma.matchInnings.deleteMany({ where: { matchId } }),
    prisma.matchLineup.deleteMany({ where: { matchId } }),
    prisma.match.update({
      where: { id: matchId },
      data: { status: "SCHEDULED", tossWinnerId: null, tossDecision: null, currentInnings: 1, resultType: null, winnerTeamId: null, resultSummary: null },
    }),
  ]);
  revalidatePath(`/leagues/${m.tournamentId}`);
  return { ok: "Match reset. It can be scored again from the start." };
}
