import assert from "node:assert/strict";
import { teamRecord } from "../lib/team-record";
const d = new Date();
const M = (stage: string, h: string, a: string, w: string | null, status = "COMPLETED", rt: string | null = w ? "WIN" : "NO_RESULT") => ({ stage, status, resultType: rt, winnerTeamId: w, homeTeamId: h, awayTeamId: a });
const r = teamRecord([
  { entryId: "x1", tournament: { id: "s1", title: "Series", status: "COMPLETED", seriesType: "BILATERAL", seriesLength: 3, createdAt: d }, teams: [{ id: "x1", name: "Lions" }, { id: "y1", name: "Tigers" }],
    matches: [M("FRIENDLY", "x1", "y1", "x1"), M("FRIENDLY", "y1", "x1", "y1"), M("FRIENDLY", "x1", "y1", "x1")] },
  { entryId: "x2", tournament: { id: "t1", title: "Cup", status: "COMPLETED", seriesType: null, seriesLength: null, createdAt: d }, teams: [],
    matches: [M("LEAGUE", "x2", "z", "x2"), M("LEAGUE", "x2", "q", null), M("FINAL", "x2", "z", "z")] },
]);
assert.deepEqual(r.series, { played: 1, won: 1, lost: 0, drawn: 0 });
assert.deepEqual(r.tournaments, { played: 1, won: 0, runnerUp: 1 });
assert.equal(r.matches.played, 6); assert.equal(r.matches.won, 3); assert.equal(r.matches.lost, 2); assert.equal(r.matches.noResult, 1);
assert.equal(r.matches.winPct, 60);
assert.equal(r.events.find((e) => e.id === "s1")!.label, "Won 2-1");
console.log("team-record ok");
