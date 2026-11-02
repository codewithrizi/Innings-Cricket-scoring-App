import assert from "node:assert/strict";
import { computePointsTable, formatNrr, runsOverOvers, type CompletedMatch } from "../lib/points-table";
import { runRate, scoreboard, replay, presetRules, Keypad, type MatchSetup } from "../lib/scoring-engine";

// ICC NRR worked examples (T20, 20 overs)
const T20 = { oversPerInnings: 20, ballsPerOver: 6 };
const teams = [
  { id: "A", name: "Alpha" },
  { id: "B", name: "Bravo" },
  { id: "C", name: "Charlie" },
];
const m: CompletedMatch[] = [
  // A 200/6 (20) beat B 180 all out in 18.0 → B charged the full 20 overs
  { id: "1", homeTeamId: "A", awayTeamId: "B", resultType: "WIN", winnerTeamId: "A", innings: [{ teamId: "A", runs: 200, legalBalls: 120, allOut: false }, { teamId: "B", runs: 180, legalBalls: 108, allOut: true }], ...T20 },
  // A 150/8 (20) lost to C 151/3 in 15.4 overs (94 balls = 15.667 overs, NOT 15.4)
  { id: "2", homeTeamId: "A", awayTeamId: "C", resultType: "WIN", winnerTeamId: "C", innings: [{ teamId: "A", runs: 150, legalBalls: 120, allOut: false }, { teamId: "C", runs: 151, legalBalls: 94, allOut: false }], ...T20 },
  // Super over / no result: excluded from NRR
  { id: "3", homeTeamId: "B", awayTeamId: "C", resultType: "NO_RESULT", winnerTeamId: null, innings: [{ teamId: "B", runs: 40, legalBalls: 30, allOut: false }], ...T20 },
];
const t = computePointsTable(teams, m);
const row = (id: string) => t.find((r) => r.teamId === id)!;

// B: 180/20 − 200/20 = 9 − 10 = −1.000
assert.equal(row("B").nrr, -1);
assert.equal(formatNrr(row("B").nrr), "-1.000");
// C: 151/(94/6) − 150/20 = 9.638 − 7.5 = +2.138
assert.equal(row("C").nrr, 2.138);
// A: for (200+150)/(20+20) = 8.75 ; against (180 [charged 20] + 151 [15.667]) / 35.667 = 9.280 → −0.530
assert.equal(row("A").nrr, Math.round((350 / 40 - 331 / (20 + 94 / 6)) * 1000) / 1000);
assert.equal(row("B").played, 2); // no-result still counts as played
assert.equal(row("B").points, 1);
assert.equal(runsOverOvers(151, 94 / 6), "151/15.4");

// Head-to-head separates a two-way tie on points and NRR
const h: CompletedMatch[] = [
  { id: "a", homeTeamId: "A", awayTeamId: "B", resultType: "WIN", winnerTeamId: "B", innings: [{ teamId: "A", runs: 100, legalBalls: 120, allOut: false }, { teamId: "B", runs: 101, legalBalls: 120, allOut: false }], ...T20 },
  { id: "b", homeTeamId: "A", awayTeamId: "C", resultType: "WIN", winnerTeamId: "A", innings: [{ teamId: "A", runs: 101, legalBalls: 120, allOut: false }, { teamId: "C", runs: 100, legalBalls: 120, allOut: false }], ...T20 },
];
const ht = computePointsTable(teams.slice(0, 2), h);
assert.equal(ht[0].teamId, "B"); // B beat A head to head

// Current and required run rate use true overs (4.3 overs = 4.5)
assert.equal(runRate(27, 27), 6);
assert.equal(Math.round(runRate(40, 27) * 100) / 100, 8.89);
const setup: MatchSetup = {
  matchId: "nrr",
  title: "rr",
  rules: presetRules("CUSTOM", 2),
  teamA: { id: "A", name: "A", shortName: "A", players: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => ({ id: `a${i}`, name: `A${i}` })) },
  teamB: { id: "B", name: "B", shortName: "B", players: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => ({ id: `b${i}`, name: `B${i}` })) },
  toss: { winnerTeamId: "A", decision: "BAT" },
};
const ev = [{ kind: "START_INNINGS" as const, strikerId: "a1", nonStrikerId: "a2", bowlerId: "b1" }, ...Array.from({ length: 3 }, () => Keypad.runs(4))];
const sb = scoreboard(replay(setup, ev));
assert.equal(sb.crr, 24); // 12 runs off 3 balls = 24 per over
console.log("nrr-icc: all assertions passed ✔");

// Abandoned in the first innings → no result straight away
{
  const ab = replay(setup, [...ev, { kind: "END_INNINGS", reason: "ABANDONED" }]);
  assert.equal(ab.phase, "COMPLETED");
  assert.equal(ab.result?.type, "NO_RESULT");
  console.log("abandon: ok ✔");
}

// 5 and 7 runs (overthrows): count to the batter, not boundaries, odd runs swap strike
{
  const st = replay(setup, [...ev.slice(0, 1), Keypad.runs(5), Keypad.runs(7)]);
  const inn = st.innings[0];
  assert.equal(inn.runs, 12);
  assert.equal(inn.balls[0].isBoundary, false);
  assert.equal(inn.batters["a1"].runs, 5);
  assert.equal(inn.batters["a2"].runs, 7);
  assert.equal(inn.strikerId, "a1"); // swapped twice
  console.log("overthrows: ok ✔");
}
