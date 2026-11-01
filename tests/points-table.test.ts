import assert from "node:assert/strict";
import { computePointsTable, knockoutBracket, roundRobin, assignGroups, type CompletedMatch } from "../lib/points-table";

const teams = [
  { id: "A", name: "Alpha" },
  { id: "B", name: "Bravo" },
  { id: "C", name: "Charlie" },
];
const base = { oversPerInnings: 10, ballsPerOver: 6 };
const matches: CompletedMatch[] = [
  { id: "1", homeTeamId: "A", awayTeamId: "B", resultType: "WIN", winnerTeamId: "A", innings: [{ teamId: "A", runs: 100, legalBalls: 60, allOut: false }, { teamId: "B", runs: 80, legalBalls: 60, allOut: false }], ...base },
  { id: "2", homeTeamId: "B", awayTeamId: "C", resultType: "WIN", winnerTeamId: "C", innings: [{ teamId: "B", runs: 50, legalBalls: 30, allOut: true }, { teamId: "C", runs: 51, legalBalls: 36, allOut: false }], ...base },
  { id: "3", homeTeamId: "A", awayTeamId: "C", resultType: "NO_RESULT", winnerTeamId: null, innings: [], ...base },
];
const t = computePointsTable(teams, matches);
const A = t.find((r) => r.teamId === "A")!;
const B = t.find((r) => r.teamId === "B")!;
const C = t.find((r) => r.teamId === "C")!;
assert.equal(A.points, 3);
assert.equal(C.points, 3);
assert.equal(B.points, 0);
assert.equal(A.nrr, 2); // 10 rpo − 8 rpo
// B: for = (80+50)/(10+10 [all-out charged full]) = 6.5 ; against = (100+51)/(10+6) = 9.4375 → -2.938
assert.ok(Math.abs(B.nrr + 2.9375) < 0.001);
// C beats A on NRR? C: 51/6 - 50/10 = 8.5-5 = 3.5 → C first
assert.equal(t[0].teamId, "C");

const rr = roundRobin(["a", "b", "c", "d"]);
assert.equal(rr.length, 6);
const pairs = new Set(rr.map((f) => [f.homeTeamId, f.awayTeamId].sort().join("-")));
assert.equal(pairs.size, 6);
assert.equal(roundRobin(["a", "b", "c", "d", "e"], true).length, 20);

const kb = knockoutBracket(["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8"]);
assert.equal(kb.filter((s) => s.stage === "QUARTER_FINAL").length, 4);
assert.deepEqual([kb[0].homeTeamId, kb[0].awayTeamId], ["s1", "s8"]);
assert.equal(kb.find((s) => s.slot === "F")?.next, null);
assert.deepEqual(kb[0].next, { slot: "SF1", side: "HOME" });

const g = assignGroups([1, 2, 3, 4, 5, 6, 7, 8], 2);
assert.deepEqual(g, [[1, 4, 5, 8], [2, 3, 6, 7]]);
console.log("points-table: all assertions passed ✔");
