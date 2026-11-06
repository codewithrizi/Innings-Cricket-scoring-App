/** Achievements from a player's career numbers. Pure, so the profile and the notifier agree. */
export interface CareerNumbers {
  matches: number;
  runs: number;
  fours: number;
  sixes: number;
  highScore: number;
  fifties: number;
  hundreds: number;
  wickets: number;
  bestWickets: number;
  maidens: number;
  catches: number;
  stumpings: number;
  runOuts: number;
  wins: number;
  potm: number;
}

export interface Badge {
  id: string;
  icon: string;
  title: string;
  desc: string;
  group: "Milestones" | "Batting" | "Bowling" | "Fielding" | "Winning";
  earned: boolean;
  /** 0–1 towards the badge */
  progress: number;
  /** e.g. "34 / 50 runs" */
  have: string;
}

type Def = { id: string; icon: string; title: string; desc: string; group: Badge["group"]; stat: keyof CareerNumbers; need: number; unit: string };

const DEFS: Def[] = [
  { id: "debut", icon: "🏏", title: "Debut", desc: "Play your first match", group: "Milestones", stat: "matches", need: 1, unit: "match" },
  { id: "m10", icon: "🎽", title: "Regular", desc: "Play 10 matches", group: "Milestones", stat: "matches", need: 10, unit: "matches" },
  { id: "m50", icon: "🏅", title: "Veteran", desc: "Play 50 matches", group: "Milestones", stat: "matches", need: 50, unit: "matches" },
  { id: "m100", icon: "👑", title: "Legend", desc: "Play 100 matches", group: "Milestones", stat: "matches", need: 100, unit: "matches" },
  { id: "r100", icon: "💯", title: "Run getter", desc: "Score 100 career runs", group: "Batting", stat: "runs", need: 100, unit: "runs" },
  { id: "r500", icon: "🔥", title: "Run machine", desc: "Score 500 career runs", group: "Batting", stat: "runs", need: 500, unit: "runs" },
  { id: "r1000", icon: "⚡", title: "Thousand club", desc: "Score 1,000 career runs", group: "Batting", stat: "runs", need: 1000, unit: "runs" },
  { id: "r5000", icon: "🌟", title: "Run legend", desc: "Score 5,000 career runs", group: "Batting", stat: "runs", need: 5000, unit: "runs" },
  { id: "fifty", icon: "✋", title: "Half-century", desc: "Score 50 in a match", group: "Batting", stat: "fifties", need: 1, unit: "fifty" },
  { id: "hundred", icon: "🏆", title: "Centurion", desc: "Score 100 in a match", group: "Batting", stat: "hundreds", need: 1, unit: "hundred" },
  { id: "six10", icon: "🚀", title: "Six hitter", desc: "Hit 10 sixes", group: "Batting", stat: "sixes", need: 10, unit: "sixes" },
  { id: "six100", icon: "💥", title: "Six machine", desc: "Hit 100 sixes", group: "Batting", stat: "sixes", need: 100, unit: "sixes" },
  { id: "four100", icon: "🎯", title: "Boundary king", desc: "Hit 100 fours", group: "Batting", stat: "fours", need: 100, unit: "fours" },
  { id: "w10", icon: "🎳", title: "Wicket taker", desc: "Take 10 wickets", group: "Bowling", stat: "wickets", need: 10, unit: "wickets" },
  { id: "w50", icon: "🌀", title: "Strike bowler", desc: "Take 50 wickets", group: "Bowling", stat: "wickets", need: 50, unit: "wickets" },
  { id: "w100", icon: "☄️", title: "Wicket legend", desc: "Take 100 wickets", group: "Bowling", stat: "wickets", need: 100, unit: "wickets" },
  { id: "3for", icon: "🔱", title: "Three-for", desc: "Take 3 wickets in a match", group: "Bowling", stat: "bestWickets", need: 3, unit: "wickets in a match" },
  { id: "5for", icon: "🖐️", title: "Five-for", desc: "Take 5 wickets in a match", group: "Bowling", stat: "bestWickets", need: 5, unit: "wickets in a match" },
  { id: "maiden5", icon: "🧱", title: "Maiden master", desc: "Bowl 5 maiden overs", group: "Bowling", stat: "maidens", need: 5, unit: "maidens" },
  { id: "ct10", icon: "🧤", title: "Safe hands", desc: "Take 10 catches", group: "Fielding", stat: "catches", need: 10, unit: "catches" },
  { id: "st5", icon: "🥅", title: "Quick gloves", desc: "Make 5 stumpings", group: "Fielding", stat: "stumpings", need: 5, unit: "stumpings" },
  { id: "ro5", icon: "🎯", title: "Direct hit", desc: "Effect 5 run outs", group: "Fielding", stat: "runOuts", need: 5, unit: "run outs" },
  { id: "win10", icon: "✅", title: "Winner", desc: "Win 10 matches", group: "Winning", stat: "wins", need: 10, unit: "wins" },
  { id: "win50", icon: "🏆", title: "Champion", desc: "Win 50 matches", group: "Winning", stat: "wins", need: 50, unit: "wins" },
  { id: "potm1", icon: "⭐", title: "Player of the Match", desc: "Win a Player of the Match award", group: "Winning", stat: "potm", need: 1, unit: "award" },
  { id: "potm5", icon: "🌠", title: "Match winner", desc: "Win 5 Player of the Match awards", group: "Winning", stat: "potm", need: 5, unit: "awards" },
  { id: "potm10", icon: "💫", title: "Superstar", desc: "Win 10 Player of the Match awards", group: "Winning", stat: "potm", need: 10, unit: "awards" },
];

export function badgesFor(c: CareerNumbers): Badge[] {
  return DEFS.map((d) => {
    const v = c[d.stat] ?? 0;
    return { id: d.id, icon: d.icon, title: d.title, desc: d.desc, group: d.group, earned: v >= d.need, progress: Math.min(1, v / d.need), have: `${Math.min(v, d.need).toLocaleString("en-US")} / ${d.need.toLocaleString("en-US")} ${d.unit}` };
  });
}

/** Badges in `after` that weren't earned in `before`. */
export function newBadges(before: CareerNumbers, after: CareerNumbers): Badge[] {
  const b = new Set(badgesFor(before).filter((x) => x.earned).map((x) => x.id));
  return badgesFor(after).filter((x) => x.earned && !b.has(x.id));
}

export const BADGE_COUNT = DEFS.length;
