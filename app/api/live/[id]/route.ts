import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { prisma, hasDatabase } from "@/lib/prisma";
import { replay, type MatchSetup, type ScoringEvent } from "@/lib/scoring-engine";
import { summarize } from "@/lib/live-summary";
import { getSessionUser } from "@/lib/session";
import { applyResult, getPriors, teamKey } from "@/lib/team-ratings";
import { applyPlayerStats } from "@/lib/player-stats";
import { autoAdvanceIfPoolsDone } from "@/lib/playoffs";
import { notifyFixture, notifyUsers } from "@/lib/notify";
import { playerOfMatch } from "@/lib/awards";
import { careerNumbers } from "@/lib/badges-db";
import { newBadges } from "@/lib/badges";
import { newMissions, nextAfter, fmtNum } from "@/lib/missions";
import { getFlags } from "@/lib/feature-flags";

export const dynamic = "force-dynamic";

const sha = (v: string) => createHash("sha256").update(v).digest("hex");

/** Public snapshot — anyone can follow a match without signing in. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return NextResponse.json({ error: "Database not connected" }, { status: 503 });
  const q = new URL(req.url).searchParams;
  const have = Number(q.get("have") ?? "-1");
  const ch = q.get("h"), csh = q.get("sh");

  // Light polling (overlay, spectators): the database only sends what's new.
  //  - nothing changed → tiny "same" reply
  //  - new balls only → just those balls
  //  - anything else (undo, setup edit) → the full match
  if (Number.isInteger(have) && have >= 0 && ch && csh) {
    const rows = await prisma.$queryRaw<{ status: string; at: Date; sh: string; eh: string; n: number; ph: string | null }[]>`
      select status, "updatedAt" as at, md5(setup::text) as sh, md5(events::text) as eh, jsonb_array_length(events)::int as n,
        (select md5(coalesce(jsonb_agg(e order by o), '[]'::jsonb)::text) from jsonb_array_elements(events) with ordinality t(e, o) where o <= ${have}) as ph
      from live_matches where id = ${id}`;
    const r = rows[0];
    if (!r || r.status === "RESET") return NextResponse.json({ error: "Match not found" }, { status: 404 });
    const noStore = { headers: { "Cache-Control": "no-store" } };
    if (r.eh === ch && r.sh === csh) return NextResponse.json({ same: true }, noStore);
    if (r.sh === csh && r.ph === ch && r.n >= have) {
      const tail = await prisma.$queryRaw<{ ev: unknown[] | null }[]>`
        select (select jsonb_agg(e order by o) from jsonb_array_elements(events) with ordinality t(e, o) where o > ${have}) as ev
        from live_matches where id = ${id}`;
      return NextResponse.json({ delta: true, from: have, events: tail[0]?.ev ?? [], sentAt: r.at.getTime(), h: r.eh }, noStore);
    }
  }

  const m = await prisma.liveMatch.findUnique({
    where: { id },
    select: { id: true, setup: true, events: true, status: true, updatedAt: true, tournament: { select: { id: true, title: true } } },
  });
  if (!m || m.status === "RESET") return NextResponse.json({ error: "Match not found" }, { status: 404 });
  const hs = await prisma.$queryRaw<{ sh: string; eh: string }[]>`select md5(setup::text) as sh, md5(events::text) as eh from live_matches where id = ${id}`;
  return NextResponse.json({ setup: m.setup, events: m.events, sentAt: m.updatedAt.getTime(), tournament: m.tournament, h: hs[0]?.eh ?? null, sh: hs[0]?.sh ?? null }, { headers: { "Cache-Control": "no-store" } });
}

interface PutBody {
  setup: MatchSetup;
  events: ScoringEvent[];
  scorerKey: string;
  tournamentId?: string | null;
  fixtureId?: string | null;
}

/** Scorer device pushes the full log; the server re-validates it by replaying. */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDatabase) return NextResponse.json({ error: "Database not connected" }, { status: 503 });
  let body: PutBody;
  try {
    body = (await req.json()) as PutBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!body?.setup || !Array.isArray(body.events) || typeof body.scorerKey !== "string" || body.scorerKey.length < 16) {
    return NextResponse.json({ error: "Missing setup, events or scorer key" }, { status: 400 });
  }
  if (body.setup.matchId !== id) return NextResponse.json({ error: "Match id mismatch" }, { status: 400 });
  if (body.events.length > 3000) return NextResponse.json({ error: "Too many events" }, { status: 413 });

  let state;
  try {
    state = replay(body.setup, body.events);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Invalid scoring log" }, { status: 422 });
  }

  const existing = await prisma.liveMatch.findUnique({ where: { id }, select: { scorerKeyHash: true, fixtureId: true, tournamentId: true, ratedAt: true } });
  const keyHash = sha(body.scorerKey);
  if (existing && existing.scorerKeyHash !== keyHash) return NextResponse.json({ error: "Scoring has moved to another phone", code: "HANDED_OVER" }, { status: 403 });

  // Tournament fixture: only accept ids that really exist and belong together.
  let tournamentId = existing?.tournamentId ?? null;
  let fixtureId = existing?.fixtureId ?? null;
  if (!existing && body.fixtureId) {
    const fx = await prisma.match.findUnique({ where: { id: body.fixtureId }, select: { id: true, tournamentId: true, homeTeamId: true, awayTeamId: true } });
    const teamIds = [body.setup.teamA.id, body.setup.teamB.id];
    if (fx && fx.homeTeamId && fx.awayTeamId && teamIds.includes(fx.homeTeamId) && teamIds.includes(fx.awayTeamId)) {
      fixtureId = fx.id;
      tournamentId = fx.tournamentId;
    }
  }

  const priorsByKey = await getPriors([body.setup.teamA.name, body.setup.teamB.name]);
  const summary = summarize(state, {
    [body.setup.teamA.id]: priorsByKey[teamKey(body.setup.teamA.name)],
    [body.setup.teamB.id]: priorsByKey[teamKey(body.setup.teamB.name)],
  });
  const user = await getSessionUser();
  const data = {
    title: body.setup.title,
    ballType: body.setup.ballType ?? (body.setup.rules.singleBatter ? "PUFF" : "TENNIS"),
    status: summary.status === "UPCOMING" ? "LIVE" : summary.status,
    teamAName: body.setup.teamA.name,
    teamAShort: body.setup.teamA.shortName,
    teamBName: body.setup.teamB.name,
    teamBShort: body.setup.teamB.shortName,
    summary: summary as unknown as object,
    setup: body.setup as unknown as object,
    events: body.events as unknown as object,
    resultSummary: summary.result,
  };
  await prisma.liveMatch.upsert({
    where: { id },
    create: { id, ...data, scorerKeyHash: keyHash, scorerId: user?.id ?? null, tournamentId, fixtureId },
    update: data,
  });

  if (fixtureId) await syncFixture(fixtureId, state, body.setup);
  // Push: first upload of a fixture = match started; first time it's completed = result
  if (fixtureId && !existing) notifyFixture("start", id, fixtureId, { a: data.teamAName, b: data.teamBName });
  if (fixtureId && data.status === "COMPLETED" && !existing?.ratedAt) notifyFixture("result", id, fixtureId, { a: data.teamAName, b: data.teamBName, result: data.resultSummary });
  if (fixtureId && tournamentId && state.phase === "COMPLETED") await autoAdvanceIfPoolsDone(tournamentId).catch(() => undefined);
  if (data.status === "COMPLETED" && !existing?.ratedAt) {
    // Linked players' career numbers before this match, to spot new badges
    const linked = [...new Set([...body.setup.teamA.players, ...body.setup.teamB.players].map((p) => p.userId).filter((x): x is string => !!x))];
    const before = await careerNumbers(linked).catch(() => new Map());
    const ratingDelta = await applyResult(state);
    await applyPlayerStats(state);
    const potm = playerOfMatch({ id, status: "COMPLETED", setup: body.setup, events: body.events });
    await prisma.liveMatch.update({ where: { id }, data: { ratedAt: new Date(), ratingDelta, potm: potm ? (potm as unknown as object) : undefined } });
    const flags = await getFlags();
    if (potm?.userId && flags.potm) notifyUsers([potm.userId], { title: "⭐ Player of the Match!", body: `${potm.line} in ${data.teamAShort} vs ${data.teamBShort}. Zabardast khela, mubarak ho!`, url: `/match/${id}` });
    const after = await careerNumbers(linked).catch(() => new Map());
    for (const uid of linked) {
      const b0 = before.get(uid), a0 = after.get(uid);
      if (!b0 || !a0) continue;
      const fresh = newBadges(b0, a0);
      if (fresh.length && flags.badges) notifyUsers([uid], { title: `🏅 New badge: ${fresh[0].title}!`, body: fresh.length > 1 ? `You unlocked ${fresh.length} badges. See them on your profile.` : `${fresh[0].desc}. See all your badges on your profile.`, url: "/account#badges" });
      // Missions: one notification for the biggest one finished (a match can finish several)
      const done = flags.missions ? newMissions(b0, a0) : [];
      if (done.length) {
        const top = done.sort((x, y) => y.target - x.target)[0];
        const nx = nextAfter(top);
        notifyUsers([uid], { title: `🎯 Mission complete: ${top.title}!`, body: nx ? `${top.tier} level. Agla mission: ${fmtNum(nx)} ${top.unit}.` : `${top.tier} level. Aap ne yeh mission series mukammal kar li!`, url: "/account#missions" });
      }
    }
  }
  return NextResponse.json({ ok: true, status: data.status });
}

/** Mirror the scored match into the tournament fixture so the points table updates. */
async function syncFixture(fixtureId: string, state: ReturnType<typeof replay>, setup: MatchSetup) {
  const completed = state.phase === "COMPLETED" && state.result;
  await prisma.match.update({
    where: { id: fixtureId },
    data: {
      status: completed ? "COMPLETED" : state.phase === "INNINGS_BREAK" ? "INNINGS_BREAK" : "LIVE",
      tossWinnerId: setup.toss.winnerTeamId,
      tossDecision: setup.toss.decision,
      currentInnings: state.currentInningsIndex + 1,
      resultType: completed ? (state.result!.type === "WIN" ? "WIN" : state.result!.type === "TIE" ? "TIE" : "NO_RESULT") : null,
      winnerTeamId: completed ? state.result!.winnerTeamId : null,
      resultSummary: completed ? state.result!.summary : null,
    },
  });
  // Super overs don't count toward NRR (ICC), so only the two main innings are mirrored.
  for (const inn of state.innings.slice(0, 2)) {
    if (inn.balls.length === 0 && Object.keys(inn.batters).length === 0) continue;
    const row = {
      battingTeamId: inn.battingTeamId,
      bowlingTeamId: inn.bowlingTeamId,
      runs: inn.runs,
      wickets: inn.wickets,
      legalBalls: inn.legalBalls,
      wides: inn.extras.wides,
      noBalls: inn.extras.noBalls,
      byes: inn.extras.byes,
      legByes: inn.extras.legByes,
      penaltyRuns: inn.extras.penalty,
      target: inn.target,
      allOut: inn.completionReason === "ALL_OUT",
      isComplete: inn.isComplete,
    };
    await prisma.matchInnings.upsert({
      where: { matchId_number: { matchId: fixtureId, number: inn.number } },
      create: { matchId: fixtureId, number: inn.number, ...row },
      update: row,
    });
  }
  // Knockout progression: winner moves into the next bracket slot.
  if (completed && state.result!.winnerTeamId) {
    const fx = await prisma.match.findUnique({ where: { id: fixtureId }, select: { nextMatchId: true, nextMatchSlot: true, loserNextMatchId: true, loserNextMatchSlot: true, homeTeamId: true, awayTeamId: true } });
    // Qualifier 1: the loser gets a second chance in Qualifier 2
    const loser = fx && (fx.homeTeamId === state.result!.winnerTeamId ? fx.awayTeamId : fx.homeTeamId);
    if (fx?.loserNextMatchId && loser) {
      await prisma.match.update({ where: { id: fx.loserNextMatchId }, data: fx.loserNextMatchSlot === "AWAY" ? { awayTeamId: loser } : { homeTeamId: loser } });
    }
    if (fx?.nextMatchId) {
      await prisma.match.update({
        where: { id: fx.nextMatchId },
        data: fx.nextMatchSlot === "AWAY" ? { awayTeamId: state.result!.winnerTeamId } : { homeTeamId: state.result!.winnerTeamId },
      });
    }
  }
}
