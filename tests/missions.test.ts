import assert from "node:assert/strict";
import { missionsFor, newMissions, nextAfter, tierOf } from "../lib/missions";
import type { CareerNumbers } from "../lib/badges";

const base: CareerNumbers = { matches: 9, runs: 42, fours: 1, sixes: 0, highScore: 10, fifties: 0, hundreds: 0, wickets: 16, bestWickets: 3, maidens: 0, catches: 8, stumpings: 0, runOuts: 0, wins: 3, potm: 0 };
const m = missionsFor(base);
const runs = m.find((x) => x.stat === "runs")!;
assert.equal(runs.done.length, 0);
assert.equal(runs.next!.target, 100);
assert.equal(runs.next!.left, 58);
const wk = m.find((x) => x.stat === "wickets")!;
assert.deepEqual(wk.done.map((d) => d.target), [10]);
assert.equal(wk.next!.target, 20);
assert.equal(wk.next!.progress, 0.6); // 16 of the 10→20 step
assert.equal(m.find((x) => x.stat === "matches")!.done.length, 1); // 5 done, 10 next
assert.equal(tierOf(0), "Bronze");
assert.equal(tierOf(3), "Silver");
assert.equal(tierOf(5), "Gold");
assert.equal(tierOf(6), "Diamond");
const fresh = newMissions(base, { ...base, runs: 305, matches: 10 });
assert.deepEqual(fresh.map((d) => d.id).sort(), ["matches-10", "runs-100", "runs-200", "runs-300"].sort());
assert.equal(fresh.find((d) => d.id === "runs-300")!.tier, "Silver");
assert.equal(nextAfter(fresh.find((d) => d.id === "runs-300")!), 500);
const maxed = missionsFor({ ...base, catches: 150 }).find((x) => x.stat === "catches")!;
assert.equal(maxed.next, null);
console.log("missions: all assertions passed ✔");
