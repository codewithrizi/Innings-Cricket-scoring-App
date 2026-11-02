import { prisma } from "@/lib/prisma";
import { replay, type MatchSetup, type ScoringEvent } from "@/lib/scoring-engine";

export interface Leader {
  key: string;
  name: string;
  team: string;
  /** Player profile code (username) when the player has an account */
  code: string | null;
  photo: string | null;
  value: number;
  /** Secondary figure: balls for batters, runs conceded for bowlers */
  sub: number;
  matches: number;
}

export interface Leaders {
  runs: Leader[];
  wickets: Leader[];
  sixes: Leader[];
}

/**
 * Tournament leaderboards worked out from every scored match (live or finished).
 * Players are matched by their account when linked, otherwise by name + team.
 * Super-over innings are left out, like official stats.
 */
export async function tournamentLeaders(tournamentId: string, top = 3): Promise<Leaders> {
  const rows = await prisma.liveMatch.findMany({ where: { tournamentId, status: { not: "RESET" } }, select: { setup: true, events: true }, take: 300 });
  return computeLeaders(rows, top, async (ids) => prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, playerCode: true, photoUrl: true, image: true } }));
}

type UserRow = { id: string; playerCode: string | null; photoUrl: string | null; image: string | null };

/** Pure part (no database): aggregate leaders from match logs. */
export async function computeLeaders(rows: { setup: unknown; events: unknown }[], top: number, loadUsers: (ids: string[]) => Promise<UserRow[]>): Promise<Leaders> {
  type Acc = Leader & { matchIds: Set<string> };
  const bat = new Map<string, Acc>();
  const bowl = new Map<string, Acc>();
  const userIds = new Set<string>();

  for (const r of rows) {
    const setup = r.setup as unknown as MatchSetup;
    let state;
    try {
      state = replay(setup, r.events as unknown as ScoringEvent[]);
    } catch {
      continue;
    }
    const players = new Map([...setup.teamA.players.map((p) => [p.id, { p, team: setup.teamA.name }] as const), ...setup.teamB.players.map((p) => [p.id, { p, team: setup.teamB.name }] as const)]);
    const keyOf = (id: string) => {
      const hit = players.get(id);
      const uid = hit?.p.userId;
      if (uid) userIds.add(uid);
      return { key: uid ? `u:${uid}` : `n:${(hit?.team ?? "").toLowerCase()}|${(hit?.p.name ?? id).toLowerCase()}`, name: hit?.p.name ?? "Player", team: hit?.team ?? "", uid };
    };
    const get = (m: Map<string, Acc>, id: string): Acc => {
      const k = keyOf(id);
      let a = m.get(k.key);
      if (!a) {
        a = { key: k.key, name: k.name, team: k.team, code: null, photo: null, value: 0, sub: 0, matches: 0, matchIds: new Set() };
        m.set(k.key, a);
      }
      a.matchIds.add(setup.matchId);
      return a;
    };
    for (const inn of state.innings) {
      if (inn.isSuperOver) continue;
      for (const b of Object.values(inn.batters)) {
        const a = get(bat, b.id);
        a.value += b.runs;
        a.sub += b.balls;
        (a as Acc & { six?: number }).six = ((a as Acc & { six?: number }).six ?? 0) + b.sixes;
      }
      for (const w of Object.values(inn.bowlers)) {
        const a = get(bowl, w.id);
        a.value += w.wickets;
        a.sub += w.runs;
      }
    }
  }

  // Attach usernames / photos for linked players
  if (userIds.size) {
    const users = await loadUsers([...userIds]);
    const byId = new Map(users.map((u) => [u.id, u]));
    for (const m of [bat, bowl]) {
      for (const a of m.values()) {
        if (!a.key.startsWith("u:")) continue;
        const u = byId.get(a.key.slice(2));
        if (u) {
          a.code = u.playerCode;
          a.photo = u.photoUrl ?? u.image ?? null;
        }
      }
    }
  }

  const finish = (list: Acc[]): Leader[] => list.map(({ matchIds, ...rest }) => ({ ...rest, matches: matchIds.size }));
  const runs = [...bat.values()].filter((a) => a.value > 0).sort((x, y) => y.value - x.value || x.sub - y.sub).slice(0, top);
  const wickets = [...bowl.values()].filter((a) => a.value > 0).sort((x, y) => y.value - x.value || x.sub - y.sub).slice(0, top);
  const sixes = [...bat.values()]
    .map((a) => ({ ...a, value: (a as Acc & { six?: number }).six ?? 0, sub: a.value }))
    .filter((a) => a.value > 0)
    .sort((x, y) => y.value - x.value || y.sub - x.sub)
    .slice(0, top) as Acc[];
  return { runs: finish(runs), wickets: finish(wickets), sixes: finish(sixes) };
}
