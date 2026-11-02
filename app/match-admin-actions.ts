"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { randomBytes } from "node:crypto";
import { auth } from "@/auth";
import { prisma, hasDatabase } from "@/lib/prisma";
import { isTournamentAdmin } from "@/lib/tournament-admin";
import { unrateLiveMatch } from "@/lib/match-undo";
import { MATCH_TYPES, stageOf, type MatchType } from "@/lib/stages";
import { relinkPlayoffs } from "@/lib/playoffs";

const TYPES = new Set(MATCH_TYPES.map((x) => x.value));

/** Turn a picked type into stage + a free bracket slot (SF1/SF2, QF1–QF4). */
async function placement(tournamentId: string, type: MatchType, exceptMatchId?: string) {
  const pools = await prisma.tournamentGroup.count({ where: { tournamentId } });
  const { stage, slot } = stageOf(type, pools > 0);
  if (slot === "SF" || slot === "QF") {
    const max = slot === "SF" ? 2 : 4;
    const taken = new Set((await prisma.match.findMany({ where: { tournamentId, stage, NOT: exceptMatchId ? { id: exceptMatchId } : undefined }, select: { bracketSlot: true } })).map((x) => x.bracketSlot));
    for (let i = 1; i <= max + 4; i++) if (!taken.has(`${slot}${i}`)) return { stage, slot: `${slot}${i}` };
  }
  return { stage, slot };
}

export type AdminResult = { error?: string; ok?: string } | undefined;

async function adminFor(matchId: string) {
  const s = await auth();
  if (!s?.user?.id) redirect("/login");
  const m = await prisma.match.findUnique({ where: { id: matchId }, select: { id: true, tournamentId: true, status: true, nextMatchId: true, nextMatchSlot: true, loserNextMatchId: true, loserNextMatchSlot: true, winnerTeamId: true, homeTeamId: true, awayTeamId: true, stage: true, bracketSlot: true } });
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
  const type = String(form.get("matchType") ?? "") as MatchType;
  let typeData = {};
  if (TYPES.has(type)) {
    const place = await placement(m.tournamentId!, type, matchId);
    const sameType = place.stage === m.stage && (place.slot ?? null)?.replace(/\d+$/, "") === (m.bracketSlot ?? null)?.replace(/\d+$/, "");
    if (!sameType) typeData = { stage: place.stage, bracketSlot: place.slot, ...(place.stage === "GROUP" || place.stage === "LEAGUE" ? {} : { groupId: null }) };
  }
  const groupId = String(form.get("groupId") ?? "");
  await prisma.match.update({
    where: { id: matchId },
    data: {
      ...typeData,
      ...(groupId ? { groupId } : {}),
      scheduledAt: parseLocal(String(form.get("scheduledAt") ?? "")),
      venue: String(form.get("venue") ?? "").trim().slice(0, 80) || null,
      ...(!started && overs >= 1 && overs <= 50 ? { oversPerInnings: overs } : {}),
      ...(!started ? { homeTeamId: home, awayTeamId: away } : {}),
    },
  });
  await relinkPlayoffs(m.tournamentId!);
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

  // Qualifier 1: take the loser back out of Qualifier 2 (only if it hasn't started)
  if (m.loserNextMatchId && m.winnerTeamId) {
    const loser = m.homeTeamId === m.winnerTeamId ? m.awayTeamId : m.homeTeamId;
    const q2 = await prisma.match.findUnique({ where: { id: m.loserNextMatchId }, select: { status: true, homeTeamId: true, awayTeamId: true } });
    const q2Live = await prisma.liveMatch.findUnique({ where: { fixtureId: m.loserNextMatchId }, select: { id: true } });
    if (q2 && !q2Live && q2.status !== "COMPLETED") {
      await prisma.match.update({ where: { id: m.loserNextMatchId }, data: m.loserNextMatchSlot === "AWAY" ? { awayTeamId: q2.awayTeamId === loser ? null : q2.awayTeamId } : { homeTeamId: q2.homeTeamId === loser ? null : q2.homeTeamId } });
    }
  }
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

/** Admin adds a match by hand: any type (group, qualifier, eliminator, semi-final, final…). */
export async function createFixture(tournamentId: string, _: AdminResult, form: FormData): Promise<AdminResult> {
  if (!hasDatabase) return { error: "Database is not connected yet." };
  const s = await auth();
  if (!s?.user?.id) redirect("/login");
  if (!(await isTournamentAdmin(s.user.id, tournamentId))) return { error: "Only the tournament admin or club owner can add matches." };
  const t = await prisma.tournament.findUnique({ where: { id: tournamentId }, select: { oversPerInnings: true, ballsPerOver: true, maxOversPerBowler: true, playersPerSide: true, matchFormat: true } });
  if (!t) return { error: "Tournament not found" };
  const type = String(form.get("matchType") ?? "") as MatchType;
  if (!TYPES.has(type)) return { error: "Pick the match type." };
  const home = String(form.get("homeTeamId") ?? "") || null;
  const away = String(form.get("awayTeamId") ?? "") || null;
  if (home && away && home === away) return { error: "Pick two different teams." };
  if (type === "GROUP" && (!home || !away)) return { error: "A group match needs both teams." };
  const ids = [home, away].filter(Boolean) as string[];
  if (ids.length && (await prisma.tournamentTeam.count({ where: { tournamentId, id: { in: ids } } })) !== ids.length) return { error: "Teams must be from this tournament." };
  const place = await placement(tournamentId, type);
  let groupId: string | null = null;
  if (place.stage === "GROUP") {
    groupId = String(form.get("groupId") ?? "") || (await prisma.tournamentTeam.findUnique({ where: { id: home! }, select: { groupId: true } }))?.groupId || null;
    if (!groupId) return { error: "Pick the pool for this group match." };
  }
  const last = await prisma.match.aggregate({ where: { tournamentId }, _max: { matchNumber: true } });
  await prisma.match.create({
    data: {
      tournamentId,
      oversPerInnings: t.oversPerInnings,
      ballsPerOver: t.ballsPerOver,
      maxOversPerBowler: t.maxOversPerBowler,
      playersPerSide: t.playersPerSide,
      matchFormat: t.matchFormat,
      stage: place.stage,
      bracketSlot: place.slot,
      groupId,
      matchNumber: (last._max.matchNumber ?? 0) + 1,
      homeTeamId: home,
      awayTeamId: away,
      scheduledAt: parseLocal(String(form.get("scheduledAt") ?? "")),
      venue: String(form.get("venue") ?? "").trim().slice(0, 80) || null,
    },
  });
  await relinkPlayoffs(tournamentId);
  await prisma.tournament.update({ where: { id: tournamentId }, data: { status: "ONGOING" } }).catch(() => undefined);
  revalidatePath(`/leagues/${tournamentId}`);
  return { ok: `${MATCH_TYPES.find((x) => x.value === type)?.label} added.` };
}
