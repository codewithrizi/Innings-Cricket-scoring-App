import { replay, type BallRecord, type DismissalType, type MatchSetup, type MatchState, type ScoringEvent } from "@/lib/scoring-engine";

/**
 * Tournament statistics, worked out from every scored match of one tournament.
 *
 * Conventions follow ICC scorecards:
 *  - Balls faced include no-balls and byes/leg-byes, never wides.
 *  - Batting strike rate = runs / balls faced × 100. Average = runs / times out (not-outs and retired hurt don't count).
 *  - Runs conceded by a bowler include wides and no-balls, never byes or leg-byes.
 *  - Economy = runs conceded / overs bowled. Bowling average = runs / wickets, bowling strike rate = balls / wickets.
 *  - Bowlers are credited with bowled, caught, lbw, stumped and hit wicket (not run outs).
 *  - A dot ball is a legal delivery off which the bowler concedes nothing.
 *  - Super Over innings are left out, as in official records.
 *
 * Players are matched across matches by their account when linked, otherwise by team + name.
 */

export interface PlayerTotals {
  key: string;
  name: string;
  team: string;
  userId: string | null;
  matches: number;
  // batting
  innings: number;
  runs: number;
  balls: number;
  outs: number;
  notOuts: number;
  fours: number;
  sixes: number;
  fifties: number;
  hundreds: number;
  ducks: number;
  highest: { runs: number; balls: number; notOut: boolean; vs: string } | null;
  // bowling
  bowlInnings: number;
  legalBalls: number;
  conceded: number;
  wickets: number;
  maidens: number;
  dots: number;
  wides: number;
  noBalls: number;
  best: { wickets: number; runs: number; balls: number; vs: string } | null;
  // fielding
  catches: number;
  stumpings: number;
  runOuts: number;
  // fantasy
  points: number;
  pointsByMatch: { matchId: string; title: string; points: number; parts: FantasyParts }[];
}

export interface FantasyParts {
  playing: number;
  batting: number;
  bowling: number;
  fielding: number;
  bonus: number;
}

export interface StatsRow {
  key: string;
  name: string;
  team: string;
  userId: string | null;
  /** Main figure, already formatted (e.g. "312", "146.15", "4/12") */
  value: string;
  /** Secondary detail (e.g. "198 balls · 7 inns") */
  detail: string;
}

export interface TournamentStats {
  matchesCounted: number;
  completedMatches: number;
  bpo: number;
  minSrBalls: number;
  minEconBalls: number;
  categories: { id: string; title: string; group: "Batting" | "Bowling" | "Fielding" | "Fantasy"; note?: string; rows: StatsRow[] }[];
  fantasy: PlayerTotals[];
  players: PlayerTotals[];
}

export const FANTASY_RULES: { group: string; items: [string, string][] }[] = [
  { group: "Playing", items: [["In the playing XI", "+4"]] },
  {
    group: "Batting",
    items: [
      ["Each run", "+1"],
      ["Each four (bonus)", "+1"],
      ["Each six (bonus)", "+2"],
      ["30 runs", "+4"],
      ["50 runs", "+8"],
      ["100 runs", "+16"],
      ["Out for 0", "−2"],
    ],
  },
  {
    group: "Bowling",
    items: [
      ["Each wicket (not run out)", "+25"],
      ["Bowled or LBW (bonus)", "+8"],
      ["3 wickets", "+4"],
      ["4 wickets", "+8"],
      ["5 wickets", "+16"],
      ["Maiden over", "+12"],
      ["Each dot ball", "+1"],
    ],
  },
  { group: "Fielding", items: [["Catch", "+8"], ["3 catches (bonus)", "+4"], ["Stumping", "+12"], ["Run out", "+10"]] },
  {
    group: "Economy (2+ overs)",
    items: [
      ["Below 5", "+6"],
      ["5 to 5.99", "+4"],
      ["6 to 7", "+2"],
      ["10 to 11", "−2"],
      ["11.01 to 12", "−4"],
      ["Above 12", "−6"],
    ],
  },
  {
    group: "Strike rate (10+ balls)",
    items: [
      ["Above 170", "+6"],
      ["150.01 to 170", "+4"],
      ["130 to 150", "+2"],
      ["60 to 70", "−2"],
      ["50 to 59.99", "−4"],
      ["Below 50", "−6"],
    ],
  },
];

const BOWLER_CREDITED: ReadonlySet<DismissalType> = new Set(["BOWLED", "CAUGHT", "LBW", "STUMPED", "HIT_WICKET", "NET_CATCH", "BODY_HIT", "WALL_CATCH", "SIX_OUT"]);
const CATCHES: ReadonlySet<DismissalType> = new Set(["CAUGHT", "NET_CATCH", "WALL_CATCH"]);

export const sr = (runs: number, balls: number) => (balls ? (runs * 100) / balls : 0);
export const econ = (runs: number, balls: number, bpo: number) => (balls ? (runs * bpo) / balls : 0);
export const oversText = (balls: number, bpo: number) => `${Math.floor(balls / bpo)}${balls % bpo ? `.${balls % bpo}` : ""}`;
const f2 = (n: number) => n.toFixed(2);

function economyPoints(runs: number, balls: number, bpo: number): number {
  if (balls < 2 * bpo) return 0;
  const e = econ(runs, balls, bpo);
  if (e < 5) return 6;
  if (e < 6) return 4;
  if (e <= 7) return 2;
  if (e >= 10 && e <= 11) return -2;
  if (e > 11 && e <= 12) return -4;
  if (e > 12) return -6;
  return 0;
}

function strikeRatePoints(runs: number, balls: number): number {
  if (balls < 10) return 0;
  const s = sr(runs, balls);
  if (s > 170) return 6;
  if (s > 150) return 4;
  if (s >= 130) return 2;
  if (s < 50) return -6;
  if (s < 60) return -4;
  if (s <= 70) return -2;
  return 0;
}

export interface MatchRow {
  id: string;
  status: string;
  setup: unknown;
  events: unknown;
}

/** Pure: totals for every player in the given matches. */
export function computeTournamentStats(rows: MatchRow[]): TournamentStats {
  const players = new Map<string, PlayerTotals>();
  let bpo = 6;
  let matchesCounted = 0;
  let completedMatches = 0;

  for (const r of rows) {
    if (r.status === "RESET") continue;
    const setup = r.setup as MatchSetup;
    let state: MatchState;
    try {
      state = replay(setup, r.events as ScoringEvent[]);
    } catch {
      continue;
    }
    matchesCounted++;
    bpo = setup.rules.ballsPerOver || 6;
    const done = state.phase === "COMPLETED";
    if (done) completedMatches++;

    const teamOf = new Map<string, { name: string; opp: string; pid: string; userId?: string; pname: string }>();
    for (const [t, o] of [
      [setup.teamA, setup.teamB],
      [setup.teamB, setup.teamA],
    ] as const) {
      for (const p of t.players) teamOf.set(p.id, { name: t.name, opp: o.shortName || o.name, pid: p.id, userId: p.userId, pname: p.name });
    }
    const keyOf = (pid: string) => {
      const t = teamOf.get(pid);
      return t?.userId ? `u:${t.userId}` : `n:${(t?.name ?? "").toLowerCase()}|${(t?.pname ?? pid).toLowerCase()}`;
    };
    const acc = (pid: string): PlayerTotals => {
      const k = keyOf(pid);
      let a = players.get(k);
      const t = teamOf.get(pid);
      if (!a) {
        a = {
          key: k,
          name: t?.pname ?? "Player",
          team: t?.name ?? "",
          userId: t?.userId ?? null,
          matches: 0,
          innings: 0,
          runs: 0,
          balls: 0,
          outs: 0,
          notOuts: 0,
          fours: 0,
          sixes: 0,
          fifties: 0,
          hundreds: 0,
          ducks: 0,
          highest: null,
          bowlInnings: 0,
          legalBalls: 0,
          conceded: 0,
          wickets: 0,
          maidens: 0,
          dots: 0,
          wides: 0,
          noBalls: 0,
          best: null,
          catches: 0,
          stumpings: 0,
          runOuts: 0,
          points: 0,
          pointsByMatch: [],
        };
        players.set(k, a);
      }
      return a;
    };

    // Per-match working figures (for fantasy)
    const m = new Map<string, { runs: number; balls: number; fours: number; sixes: number; batted: boolean; out: boolean; wkts: number; bowledLbw: number; conceded: number; legal: number; maidens: number; dots: number; catches: number; stumpings: number; runOuts: number }>();
    const mm = (pid: string) => {
      const k = keyOf(pid);
      let x = m.get(k);
      if (!x) {
        x = { runs: 0, balls: 0, fours: 0, sixes: 0, batted: false, out: false, wkts: 0, bowledLbw: 0, conceded: 0, legal: 0, maidens: 0, dots: 0, catches: 0, stumpings: 0, runOuts: 0 };
        m.set(k, x);
      }
      return x;
    };

    // Everyone in a playing XI played the match
    for (const t of [setup.teamA, setup.teamB]) for (const p of t.players) acc(p.id).matches++;

    for (const inn of state.innings) {
      if (inn.isSuperOver) continue;
      for (const b of Object.values(inn.batters)) {
        const a = acc(b.id);
        const x = mm(b.id);
        a.innings++;
        a.runs += b.runs;
        a.balls += b.balls;
        a.fours += b.fours;
        a.sixes += b.sixes;
        if (b.isOut) a.outs++;
        else a.notOuts++;
        if (b.runs >= 100) a.hundreds++;
        else if (b.runs >= 50) a.fifties++;
        if (b.isOut && b.runs === 0) a.ducks++;
        const vs = teamOf.get(b.id)?.opp ?? "";
        if (!a.highest || b.runs > a.highest.runs || (b.runs === a.highest.runs && b.balls < a.highest.balls)) a.highest = { runs: b.runs, balls: b.balls, notOut: !b.isOut, vs };
        x.batted = true;
        x.runs += b.runs;
        x.balls += b.balls;
        x.fours += b.fours;
        x.sixes += b.sixes;
        x.out = x.out || b.isOut;
      }
      for (const w of Object.values(inn.bowlers)) {
        if (w.legalBalls === 0 && w.runs === 0 && w.wickets === 0) continue;
        const a = acc(w.id);
        const x = mm(w.id);
        a.bowlInnings++;
        a.legalBalls += w.legalBalls;
        a.conceded += w.runs;
        a.wickets += w.wickets;
        a.maidens += w.maidens;
        a.dots += w.dots;
        a.wides += w.wides;
        a.noBalls += w.noBalls;
        const vs = teamOf.get(w.id)?.opp ?? "";
        if (!a.best || w.wickets > a.best.wickets || (w.wickets === a.best.wickets && w.runs < a.best.runs)) a.best = { wickets: w.wickets, runs: w.runs, balls: w.legalBalls, vs };
        x.wkts += w.wickets;
        x.conceded += w.runs;
        x.legal += w.legalBalls;
        x.maidens += w.maidens;
        x.dots += w.dots;
      }
      for (const ball of inn.balls as BallRecord[]) {
        const d = ball.dismissal;
        if (!d) continue;
        if (BOWLER_CREDITED.has(d.type) && (d.type === "BOWLED" || d.type === "LBW")) mm(ball.bowlerId).bowledLbw++;
        if (CATCHES.has(d.type)) {
          const fid = d.fielderId || ball.bowlerId;
          acc(fid).catches++;
          mm(fid).catches++;
        } else if (d.type === "STUMPED" && d.fielderId) {
          acc(d.fielderId).stumpings++;
          mm(d.fielderId).stumpings++;
        } else if (d.type === "RUN_OUT" && d.fielderId) {
          acc(d.fielderId).runOuts++;
          mm(d.fielderId).runOuts++;
        }
      }
    }

    // Fantasy points: only once the match is finished
    if (done) {
      const title = setup.title || `${setup.teamA.shortName} vs ${setup.teamB.shortName}`;
      for (const t of [setup.teamA, setup.teamB]) {
        for (const p of t.players) {
          const a = acc(p.id);
          const x = m.get(keyOf(p.id));
          const parts: FantasyParts = { playing: 4, batting: 0, bowling: 0, fielding: 0, bonus: 0 };
          if (x) {
            if (x.batted) {
              parts.batting += x.runs + x.fours + 2 * x.sixes;
              if (x.runs >= 100) parts.bonus += 16;
              else if (x.runs >= 50) parts.bonus += 8;
              else if (x.runs >= 30) parts.bonus += 4;
              if (x.out && x.runs === 0) parts.batting -= 2;
              parts.bonus += strikeRatePoints(x.runs, x.balls);
            }
            parts.bowling += 25 * x.wkts + 8 * x.bowledLbw + 12 * x.maidens + x.dots;
            if (x.wkts >= 5) parts.bonus += 16;
            else if (x.wkts >= 4) parts.bonus += 8;
            else if (x.wkts >= 3) parts.bonus += 4;
            if (x.legal) parts.bonus += economyPoints(x.conceded, x.legal, bpo);
            parts.fielding += 8 * x.catches + (x.catches >= 3 ? 4 : 0) + 12 * x.stumpings + 10 * x.runOuts;
          }
          const pts = parts.playing + parts.batting + parts.bowling + parts.fielding + parts.bonus;
          a.points += pts;
          a.pointsByMatch.push({ matchId: setup.matchId, title, points: pts, parts });
        }
      }
    }
  }

  const all = [...players.values()];
  const row = (p: PlayerTotals, value: string, detail: string): StatsRow => ({ key: p.key, name: p.name, team: p.team, userId: p.userId, value, detail });
  const top = <T,>(list: T[], n = 20) => list.slice(0, n);
  const minSrBalls = 20;
  const minEconBalls = 3 * bpo;
  const inns = (n: number) => `${n} inn${n === 1 ? "" : "s"}`;

  const categories: TournamentStats["categories"] = [
    {
      id: "runs",
      title: "Most runs",
      group: "Batting",
      rows: top(all.filter((p) => p.runs > 0).sort((a, b) => b.runs - a.runs || a.balls - b.balls)).map((p) =>
        row(p, String(p.runs), `${inns(p.innings)} · avg ${p.outs ? f2(p.runs / p.outs) : "–"} · SR ${f2(sr(p.runs, p.balls))}`),
      ),
    },
    {
      id: "highest",
      title: "Highest score",
      group: "Batting",
      rows: top(all.filter((p) => p.highest && p.highest.runs > 0).sort((a, b) => b.highest!.runs - a.highest!.runs || a.highest!.balls - b.highest!.balls)).map((p) =>
        row(p, `${p.highest!.runs}${p.highest!.notOut ? "*" : ""}`, `${p.highest!.balls} balls · vs ${p.highest!.vs}`),
      ),
    },
    {
      id: "sr",
      title: "Best strike rate",
      group: "Batting",
      note: `Minimum ${minSrBalls} balls faced`,
      rows: top(all.filter((p) => p.balls >= minSrBalls).sort((a, b) => sr(b.runs, b.balls) - sr(a.runs, a.balls))).map((p) => row(p, f2(sr(p.runs, p.balls)), `${p.runs} runs · ${p.balls} balls`)),
    },
    {
      id: "sixes",
      title: "Most sixes",
      group: "Batting",
      rows: top(all.filter((p) => p.sixes > 0).sort((a, b) => b.sixes - a.sixes || b.runs - a.runs)).map((p) => row(p, String(p.sixes), `${p.runs} runs · ${inns(p.innings)}`)),
    },
    {
      id: "fours",
      title: "Most fours",
      group: "Batting",
      rows: top(all.filter((p) => p.fours > 0).sort((a, b) => b.fours - a.fours || b.runs - a.runs)).map((p) => row(p, String(p.fours), `${p.runs} runs · ${inns(p.innings)}`)),
    },
    {
      id: "fifties",
      title: "Most fifties",
      group: "Batting",
      note: "100s counted separately",
      rows: top(all.filter((p) => p.fifties + p.hundreds > 0).sort((a, b) => b.hundreds - a.hundreds || b.fifties - a.fifties || b.runs - a.runs)).map((p) =>
        row(p, String(p.fifties), `${p.hundreds} hundred${p.hundreds === 1 ? "" : "s"} · ${p.runs} runs`),
      ),
    },
    {
      id: "wickets",
      title: "Most wickets",
      group: "Bowling",
      rows: top(all.filter((p) => p.wickets > 0).sort((a, b) => b.wickets - a.wickets || a.conceded - b.conceded)).map((p) =>
        row(p, String(p.wickets), `${oversText(p.legalBalls, bpo)} ov · avg ${f2(p.conceded / p.wickets)} · econ ${f2(econ(p.conceded, p.legalBalls, bpo))}`),
      ),
    },
    {
      id: "best",
      title: "Best bowling figures",
      group: "Bowling",
      rows: top(all.filter((p) => p.best && p.best.wickets > 0).sort((a, b) => b.best!.wickets - a.best!.wickets || a.best!.runs - b.best!.runs)).map((p) =>
        row(p, `${p.best!.wickets}/${p.best!.runs}`, `${oversText(p.best!.balls, bpo)} ov · vs ${p.best!.vs}`),
      ),
    },
    {
      id: "econ",
      title: "Best economy",
      group: "Bowling",
      note: `Minimum ${minEconBalls / bpo} overs bowled`,
      rows: top(all.filter((p) => p.legalBalls >= minEconBalls).sort((a, b) => econ(a.conceded, a.legalBalls, bpo) - econ(b.conceded, b.legalBalls, bpo))).map((p) =>
        row(p, f2(econ(p.conceded, p.legalBalls, bpo)), `${oversText(p.legalBalls, bpo)} ov · ${p.conceded} runs · ${p.wickets} wkts`),
      ),
    },
    {
      id: "dots",
      title: "Most dot balls",
      group: "Bowling",
      rows: top(all.filter((p) => p.dots > 0).sort((a, b) => b.dots - a.dots || a.conceded - b.conceded)).map((p) =>
        row(p, String(p.dots), `${oversText(p.legalBalls, bpo)} ov · ${Math.round((p.dots * 100) / Math.max(1, p.legalBalls))}% of balls`),
      ),
    },
    {
      id: "maidens",
      title: "Most maidens",
      group: "Bowling",
      rows: top(all.filter((p) => p.maidens > 0).sort((a, b) => b.maidens - a.maidens || b.wickets - a.wickets)).map((p) => row(p, String(p.maidens), `${oversText(p.legalBalls, bpo)} ov · ${p.wickets} wkts`)),
    },
    {
      id: "catches",
      title: "Most catches",
      group: "Fielding",
      rows: top(all.filter((p) => p.catches > 0).sort((a, b) => b.catches - a.catches)).map((p) =>
        row(p, String(p.catches), [p.stumpings && `${p.stumpings} stumping${p.stumpings === 1 ? "" : "s"}`, p.runOuts && `${p.runOuts} run out${p.runOuts === 1 ? "" : "s"}`].filter(Boolean).join(" · ") || `${p.matches} matches`),
      ),
    },
  ];

  const fantasy = all.filter((p) => p.pointsByMatch.length > 0).sort((a, b) => b.points - a.points || b.runs - a.runs);
  return { matchesCounted, completedMatches, bpo, minSrBalls, minEconBalls, categories, fantasy, players: all };
}
