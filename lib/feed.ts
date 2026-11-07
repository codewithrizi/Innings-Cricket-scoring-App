import { prisma, hasDatabase } from "@/lib/prisma";
import type { LiveSummary } from "@/lib/live-summary";
import type { LiveCardData } from "@/components/LiveMatchCard";

export interface FeedGroup {
  key: string;
  title: string;
  /** Tournament the viewer is part of (organiser, captain or player) */
  mine?: boolean;
  href: string | null;
  matches: LiveCardData[];
}

/** Live and recently finished matches, grouped by tournament (quick matches last). */
export async function getLiveFeed(opts: { completedHours?: number; take?: number; myTournamentIds?: string[] } = {}): Promise<FeedGroup[]> {
  if (!hasDatabase) return [];
  const since = new Date(Date.now() - (opts.completedHours ?? 24) * 3600_000);
  const staleLive = new Date(Date.now() - 12 * 3600_000);
  try {
    const rows = await prisma.liveMatch.findMany({
      where: { OR: [{ status: { notIn: ["COMPLETED", "RESET"] }, updatedAt: { gte: staleLive } }, { status: "COMPLETED", updatedAt: { gte: since } }] },
      orderBy: [{ updatedAt: "desc" }],
      take: opts.take ?? 40,
      select: { id: true, title: true, ballType: true, status: true, summary: true, updatedAt: true, tournament: { select: { id: true, title: true } } },
    });
    const groups = new Map<string, FeedGroup>();
    for (const r of rows) {
      const key = r.tournament?.id ?? "quick";
      if (!groups.has(key)) groups.set(key, { key, title: r.tournament?.title ?? "Quick matches", href: r.tournament ? `/leagues/${r.tournament.id}` : null, matches: [] });
      groups.get(key)!.matches.push({ id: r.id, title: r.title, ballType: r.ballType, status: r.status, summary: r.summary as unknown as LiveSummary, updatedAt: r.updatedAt.toISOString() });
    }
    // Live first inside each group
    for (const g of groups.values()) g.matches.sort((x, y) => Number(y.status !== "COMPLETED") - Number(x.status !== "COMPLETED"));
    const mine = new Set(opts.myTournamentIds ?? []);
    for (const g of groups.values()) g.mine = mine.has(g.key);
    // Your tournaments first, then other tournaments, quick matches last.
    const rank = (g: FeedGroup) => (g.mine ? 0 : g.key === "quick" ? 2 : 1);
    return [...groups.values()].sort((x, y) => rank(x) - rank(y));
  } catch {
    return [];
  }
}

/** Tournaments a user organises, captains a team in, or plays in. */
export async function myTournamentIds(userId: string): Promise<string[]> {
  if (!hasDatabase) return [];
  try {
    const rows = await prisma.tournament.findMany({
      where: {
        OR: [
          { organizerId: userId },
          { teams: { some: { captainId: userId } } },
          { teams: { some: { squad: { some: { userId } } } } },
          { club: { followers: { some: { userId } } }, status: { not: "DRAFT" } },
        ],
      },
      select: { id: true },
      take: 100,
    });
    return rows.map((r) => r.id);
  } catch {
    return [];
  }
}

export interface UpcomingFixture {
  id: string;
  tournamentId: string;
  tournament: string;
  mine: boolean;
  matchNumber: number | null;
  scheduledAt: string | null;
  venue: string | null;
  home: { name: string; shortName: string; logoUrl: string | null; color: string | null };
  away: { name: string; shortName: string; logoUrl: string | null; color: string | null };
}

/** Tournament fixtures that haven't started yet (published tournaments), soonest first; your tournaments first. */
export async function getUpcoming(opts: { take?: number; myTournamentIds?: string[] } = {}): Promise<UpcomingFixture[]> {
  if (!hasDatabase) return [];
  try {
    const rows = await prisma.match.findMany({
      where: {
        status: "SCHEDULED",
        homeTeamId: { not: null },
        awayTeamId: { not: null },
        tournament: { status: { not: "DRAFT" } },
        OR: [{ scheduledAt: null }, { scheduledAt: { gte: new Date(Date.now() - 6 * 3600_000) } }],
      },
      orderBy: [{ scheduledAt: { sort: "asc", nulls: "last" } }, { matchNumber: "asc" }],
      take: 60,
      select: {
        id: true,
        matchNumber: true,
        scheduledAt: true,
        venue: true,
        tournamentId: true,
        tournament: { select: { title: true } },
        homeTeam: { select: { name: true, shortName: true, logoUrl: true, primaryColor: true } },
        awayTeam: { select: { name: true, shortName: true, logoUrl: true, primaryColor: true } },
      },
    });
    // Fixtures already being scored show under Live, not here
    const started = new Set(
      (await prisma.liveMatch.findMany({ where: { fixtureId: { in: rows.map((r) => r.id) } }, select: { fixtureId: true } })).map((l) => l.fixtureId),
    );
    const mine = new Set(opts.myTournamentIds ?? []);
    return rows
      .filter((r) => r.homeTeam && r.awayTeam && r.tournamentId && !started.has(r.id))
      .map((r) => ({
        id: r.id,
        tournamentId: r.tournamentId!,
        tournament: r.tournament?.title ?? "",
        mine: mine.has(r.tournamentId!),
        matchNumber: r.matchNumber,
        scheduledAt: r.scheduledAt?.toISOString() ?? null,
        venue: r.venue,
        home: { name: r.homeTeam!.name, shortName: r.homeTeam!.shortName, logoUrl: r.homeTeam!.logoUrl, color: r.homeTeam!.primaryColor },
        away: { name: r.awayTeam!.name, shortName: r.awayTeam!.shortName, logoUrl: r.awayTeam!.logoUrl, color: r.awayTeam!.primaryColor },
      }))
      .sort((a, b) => Number(b.mine) - Number(a.mine))
      .slice(0, opts.take ?? 12);
  } catch {
    return [];
  }
}
