import { NextResponse } from "next/server";
import { prisma, hasDatabase } from "@/lib/prisma";
import { pushToUsers, fixtureUserIds, teamUserIds } from "@/lib/push";
import { funReminder, matchToday, matchTomorrow, weeklySummary } from "@/lib/push-messages";
import { computeTournamentStats } from "@/lib/tournament-stats";
import { featureOn } from "@/lib/feature-flags";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Pakistan time parts */
function pk(d = new Date()) {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return { date: `${g("year")}-${g("month")}-${g("day")}`, day: days.indexOf(g("weekday")), time: `${g("hour")}:${g("minute")}` };
}

/**
 * Daily jobs (Vercel cron, see vercel.json):
 *  ?job=morning → "Aaj match hai!" for every fixture scheduled today (both squads)
 *  ?job=evening → fun weekend reminders (Fri/Sat/Sun, and Wednesday tips) for users who keep them on
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  if (!hasDatabase) return NextResponse.json({ ok: false });
  const job = new URL(req.url).searchParams.get("job");
  const now = pk();
  let sent = 0;
  if (job === "morning") {
    // today in Pakistan = from 00:00 PKT (19:00 UTC the day before) for 24 hours
    const start = new Date(`${now.date}T00:00:00+05:00`);
    const end = new Date(start.getTime() + 24 * 3600 * 1000);
    const fixtures = await prisma.match.findMany({
      where: { scheduledAt: { gte: start, lt: end }, status: "SCHEDULED", homeTeamId: { not: null }, awayTeamId: { not: null }, tournament: { status: { not: "DRAFT" } } },
      select: { id: true, scheduledAt: true, venue: true, tournamentId: true, homeTeam: { select: { name: true } }, awayTeam: { select: { name: true } } },
      take: 200,
    });
    for (const f of fixtures) {
      const t = pk(f.scheduledAt!);
      const [h, m] = t.time.split(":").map(Number);
      const time = `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
      const msg = matchToday({ a: f.homeTeam!.name, b: f.awayTeam!.name, time, venue: f.venue ? ` · ${f.venue}` : "" });
      sent += await pushToUsers(await fixtureUserIds(f.id), { ...msg, url: `/leagues/${f.tournamentId}?tab=matches` });
    }
  } else if (job === "evening") {
    // 1. Teams playing tomorrow: "Aaj raat practice karlo, kal ka match jeetna hai!"
    const start = new Date(new Date(`${now.date}T00:00:00+05:00`).getTime() + 24 * 3600 * 1000);
    const end = new Date(start.getTime() + 24 * 3600 * 1000);
    const fixtures = await prisma.match.findMany({
      where: { scheduledAt: { gte: start, lt: end }, status: "SCHEDULED", homeTeamId: { not: null }, awayTeamId: { not: null }, tournament: { status: { not: "DRAFT" } } },
      select: { id: true, scheduledAt: true, tournamentId: true, homeTeamId: true, awayTeamId: true, homeTeam: { select: { name: true } }, awayTeam: { select: { name: true } } },
      take: 200,
    });
    const busy = new Set<string>();
    for (const f of fixtures) {
      const t = pk(f.scheduledAt!);
      const [h, m] = t.time.split(":").map(Number);
      const time = h || m ? `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}` : "match time";
      for (const [teamId, team, opp] of [
        [f.homeTeamId!, f.homeTeam!.name, f.awayTeam!.name],
        [f.awayTeamId!, f.awayTeam!.name, f.homeTeam!.name],
      ] as const) {
        const ids = (await teamUserIds(teamId)).filter((u) => !busy.has(u));
        ids.forEach((u) => busy.add(u));
        sent += await pushToUsers(ids, { ...matchTomorrow({ team, opponent: opp, time, day: now.day }), url: `/leagues/${f.tournamentId}?tab=matches` });
      }
    }
    // 2. Sunday: weekly summary for everyone who played a scored match this week (once per Sunday)
    if (now.day === 0 && (await featureOn("weeklySummary"))) {
      const mark = await prisma.appSetting.findUnique({ where: { key: "weeklySummarySent" } });
      if (mark?.value !== now.date) {
        await prisma.appSetting.upsert({ where: { key: "weeklySummarySent" }, create: { key: "weeklySummarySent", value: now.date }, update: { value: now.date } });
        const rows = await prisma.liveMatch.findMany({ where: { status: "COMPLETED", updatedAt: { gte: new Date(Date.now() - 7 * 24 * 3600 * 1000) } }, select: { id: true, status: true, setup: true, events: true }, take: 500 });
        const stats = computeTournamentStats(rows);
        for (const p of stats.players) {
          if (!p.userId || busy.has(p.userId) || p.matches === 0) continue;
          const best = p.highest && p.highest.runs >= 20 ? `${p.highest.runs}${p.highest.notOut ? "*" : ""} vs ${p.highest.vs}` : p.best && p.best.wickets >= 2 ? `${p.best.wickets}/${p.best.runs} vs ${p.best.vs}` : null;
          const n = await pushToUsers([p.userId], { ...weeklySummary({ matches: p.matches, runs: p.runs, wickets: p.wickets, catches: p.catches, best }), url: "/account" });
          sent += n;
          if (n) busy.add(p.userId);
        }
      }
    }
    // 3. Everyone else: the weekend reminder of the day
    const msg = funReminder(now.day);
    if (msg) {
      // people who use the app and kept reminders on (batch through everyone)
      let cursor: string | undefined;
      for (;;) {
        const rows = await prisma.pushToken.findMany({ where: { user: { notifyTips: true } }, select: { userId: true, token: true }, take: 500, orderBy: { token: "asc" }, ...(cursor ? { cursor: { token: cursor }, skip: 1 } : {}) });
        if (!rows.length) break;
        sent += await pushToUsers([...new Set(rows.map((r) => r.userId))].filter((u) => !busy.has(u)), { ...msg, url: "/score" });
        cursor = rows[rows.length - 1].token;
        if (rows.length < 500) break;
      }
    }
  }
  return NextResponse.json({ ok: true, job, sent });
}
