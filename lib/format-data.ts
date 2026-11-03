import { prisma } from "@/lib/prisma";
import { membersOf, planBreakdown, readPlan } from "@/lib/rounds";
import { poolStandings } from "@/lib/playoffs";
import { assignGroups } from "@/lib/points-table";

export interface FormatInput {
  title: string;
  heading: string;
  presenter: string;
  summary: string;
  color: string;
  logo: string | null;
  /** Pools of every group round (round 2, 3… show "A1"-style places until they are made) */
  groups: { name: string; round: number; teams: { name: string; pts: number | null; through: boolean }[] }[];
  /** One line per group round, e.g. "Round 2 · 2 pools · top 2 go through" */
  roundNotes: Record<number, string>;
  bracket: { name: string; matches: { a: string; b: string; win: "a" | "b" | null }[] }[];
  champion: string | null;
}

const ROUND_NAME: Record<number, string> = { 16: "Round of 16", 8: "Quarter-finals", 4: "Semi-finals", 2: "Final" };
const ROUND_STAGE: Record<number, string> = { 16: "ROUND_OF_16", 8: "QUARTER_FINAL", 4: "SEMI_FINAL", 2: "FINAL" };

/** Order seeds so 1 plays the last, 2 the second last… in a standard bracket layout. */
function bracketOrder(n: number): number[] {
  let o = [0];
  while (o.length < n) {
    const m = o.length * 2;
    o = o.flatMap((s) => [s, m - 1 - s]);
  }
  return o;
}

export async function tournamentFormat(id: string): Promise<FormatInput | null> {
  const t = await prisma.tournament.findUnique({
    where: { id },
    include: {
      club: { select: { name: true, logoUrl: true } },
      groups: { orderBy: [{ round: "asc" }, { order: "asc" }] },
      teams: { select: { id: true, name: true, shortName: true, groupId: true, seed: true }, orderBy: [{ seed: "asc" }, { createdAt: "asc" }] },
      matches: {
        where: { stage: { in: ["GROUP", "LEAGUE", "ROUND_OF_16", "QUARTER_FINAL", "SEMI_FINAL", "FINAL"] } },
        select: { id: true, stage: true, matchNumber: true, groupId: true, homeTeamId: true, awayTeamId: true, winnerTeamId: true, status: true, resultType: true, oversPerInnings: true, ballsPerOver: true, innings: { select: { battingTeamId: true, runs: true, legalBalls: true, allOut: true } } },
        orderBy: [{ matchNumber: "asc" }, { id: "asc" }],
      },
    },
  });
  if (!t) return null;
  const name = new Map(t.teams.map((x) => [x.id, x.name]));
  const nTeams = Math.max(t.teams.length, t.targetTeams ?? 0);
  const plan = readPlan(t.roundsPlan);
  const r1 = t.groups.filter((g) => g.round <= 1);
  const isSeries = !!t.seriesType || t.format === "FRIENDLY_SERIES";
  const isRR = t.format === "SINGLE_ROUND_ROBIN" || t.format === "DOUBLE_ROUND_ROBIN";
  // Pools sorted by the live points table; top teams marked once their pool is finished
  const advanceR1 = plan ? plan[0].advance : t.teamsAdvancingPerGroup;
  const groupMatches = t.matches.map((m) => ({ ...m, stage: m.stage === "LEAGUE" ? "GROUP" : m.stage }));
  const standIn = { ...t, matches: groupMatches };
  const groups: FormatInput["groups"] = [];
  if (r1.length) {
    poolStandings(standIn, r1).forEach((rows, gi) => {
      const g = r1[gi];
      const played = groupMatches.filter((m) => m.stage === "GROUP" && m.groupId === g.id);
      const done = played.length > 0 && played.every((m) => m.status === "COMPLETED");
      const any = played.some((m) => m.status === "COMPLETED");
      groups.push({ name: g.name, round: 1, teams: rows.map((r, i) => ({ name: r.name, pts: any ? r.points : null, through: done && i < advanceR1 })) });
    });
    // later group rounds from the plan
    if (plan) {
      let prevPools = r1.length;
      for (let r = 2; r <= plan.length; r++) {
        const made = t.groups.filter((g) => g.round === r);
        const adv = plan[r - 1].advance;
        if (made.length) {
          poolStandings(standIn, made).forEach((rows, gi) => {
            const g = made[gi];
            const played = groupMatches.filter((m) => m.stage === "GROUP" && m.groupId === g.id);
            const done = played.length > 0 && played.every((m) => m.status === "COMPLETED");
            const any = played.some((m) => m.status === "COMPLETED");
            groups.push({ name: `Round ${r} · ${g.name}`, round: r, teams: rows.map((x, i) => ({ name: x.name, pts: any ? x.points : null, through: done && i < adv })) });
          });
        } else {
          // places, e.g. A1 = winner of a Round ${r - 1} pool, snake-spread like the app does
          const prevAdv = plan[r - 2].advance;
          const places: string[] = [];
          for (let pos = 1; pos <= prevAdv; pos++) for (let g = 0; g < prevPools; g++) places.push(`${String.fromCharCode(65 + g)}${pos}`);
          assignGroups(places, plan[r - 1].pools).forEach((list, gi) =>
            groups.push({ name: `Round ${r} · Pool ${String.fromCharCode(65 + gi)}`, round: r, teams: list.map((x) => ({ name: x, pts: null, through: false })) }),
          );
        }
        prevPools = plan[r - 1].pools;
      }
    }
  } else if (t.teams.length && (isRR || isSeries)) {
    const fake = [{ id: "__all", round: 1, teamIds: [] as string[] }];
    const all = t.teams.map((x) => ({ ...x, groupId: "__all" }));
    const lg = groupMatches.filter((m) => m.stage === "GROUP").map((m) => ({ ...m, groupId: "__all" }));
    const rows = poolStandings({ ...t, teams: all, matches: lg }, fake)[0];
    const any = lg.some((m) => m.status === "COMPLETED");
    const done = lg.length > 0 && lg.every((m) => m.status === "COMPLETED");
    const K0 = isRR && t.playoffStyle !== "MANUAL" ? Math.max(2, t.teamsAdvancingPerGroup) : 0;
    groups.push({ name: isSeries ? "Teams" : "League", round: 1, teams: rows.map((r, i) => ({ name: r.name, pts: any ? r.points : null, through: done && i < K0 })) });
  }

  // how many reach the knockouts, and from which pools
  let K = 0;
  let pools = Math.max(1, r1.length || t.groupCount);
  let advance = t.teamsAdvancingPerGroup;
  const parts: string[] = [`${nTeams} teams`];
  if (isSeries) {
    parts.push(t.seriesLength ? `Best of ${t.seriesLength}` : "Series");
  } else if (t.format === "KNOCKOUT") {
    K = nTeams;
    parts.push("Knockout");
  } else if (t.format === "GROUP_STAGE_KNOCKOUT") {
    if (plan) {
      const b = planBreakdown(nTeams, plan);
      K = b.knockout;
      pools = plan[plan.length - 1].pools;
      advance = plan[plan.length - 1].advance;
      b.lines.forEach((l) => parts.push(`Round ${l.round}: ${l.pools} pools, top ${l.advance}`));
    } else {
      K = pools * advance;
      parts.push(`${pools} pools`, `top ${advance} go through`);
    }
  } else if (isRR) {
    K = t.playoffStyle === "MANUAL" ? 0 : Math.max(2, t.teamsAdvancingPerGroup);
    parts.push(t.format === "DOUBLE_ROUND_ROBIN" ? "Double round robin" : "Round robin", K ? `top ${K} to the playoffs` : "");
    pools = 1;
    advance = K;
  }
  parts.push(`${t.oversPerInnings} overs`);

  const bracket: FormatInput["bracket"] = [];
  let champion: string | null = null;
  if (K >= 2) {
    let size = 2;
    while (size < Math.min(K, 16)) size *= 2;
    if (size <= 16) parts.splice(parts.length - 1, 0, ROUND_NAME[size]?.toLowerCase() ?? "");
    // seed labels: A1, B1, A2, B2… (or #1, #2 for one pool)
    const seeds: string[] = [];
    if (t.format === "KNOCKOUT") seeds.push(...t.teams.map((x) => x.name));
    else for (let p = 1; p <= advance; p++) for (let g = 0; g < pools; g++) seeds.push(pools === 1 ? `#${p}` : `${String.fromCharCode(65 + g)}${p}`);
    const order = bracketOrder(size);
    for (let s = size; s >= 2; s /= 2) {
      const real = t.matches.filter((m) => m.stage === ROUND_STAGE[s]);
      const prev = bracket[bracket.length - 1];
      const matches: FormatInput["bracket"][number]["matches"] = [];
      for (let i = 0; i < s / 2; i++) {
        const m = real[i];
        const win = m?.winnerTeamId ? (m.winnerTeamId === m.homeTeamId ? "a" : m.winnerTeamId === m.awayTeamId ? "b" : null) : null;
        // teams that won the previous round move up even before this match is set
        const up = (k: number) => {
          const pm = prev?.matches[i * 2 + k];
          return pm?.win ? (pm.win === "a" ? pm.a : pm.b) : "";
        };
        if (m && (m.homeTeamId || m.awayTeamId)) matches.push({ a: name.get(m.homeTeamId ?? "") ?? up(0), b: name.get(m.awayTeamId ?? "") ?? up(1), win });
        else if (s === size) {
          const a = order[i * 2], b = order[i * 2 + 1];
          matches.push({ a: seeds[a] ?? "Bye", b: seeds[b] ?? "Bye", win: null });
        } else matches.push({ a: up(0), b: up(1), win: null });
      }
      bracket.push({ name: ROUND_NAME[s] ?? `Round of ${s}`, matches });
      if (s === 2) {
        const f = real[0];
        if (f?.winnerTeamId) champion = name.get(f.winnerTeamId) ?? null;
      }
    }
  }
  return {
    title: t.title,
    heading: isSeries ? "Series format" : "Tournament format",
    presenter: t.club?.name ?? "",
    summary: parts.filter(Boolean).join(" · "),
    color: "#0B5B3F",
    logo: t.club?.logoUrl ?? null,
    groups,
    roundNotes: Object.fromEntries((plan ?? []).map((r, i) => [i + 1, `Round ${i + 1} · ${r.pools} pool${r.pools > 1 ? "s" : ""} · top ${r.advance} go through`])),
    bracket,
    champion,
  };
}
