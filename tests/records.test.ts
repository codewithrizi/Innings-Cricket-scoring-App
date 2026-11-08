import assert from "node:assert/strict";
import { bowlerOptions, Keypad, presetRules, replay, type MatchSetup, type ScoringEvent } from "../lib/scoring-engine";
import { personalRecords } from "../lib/records";

const team = (id: string, name: string) => ({ id, name, shortName: id, players: Array.from({ length: 11 }, (_, i) => ({ id: `${id}${i + 1}`, name: `${name} ${i + 1}`, ...(id === "A" && i === 0 ? { userId: "u1" } : {}), ...(id === "A" && i === 10 ? { userId: "u2" } : {}) })) });
const setup: MatchSetup = { matchId: "m", title: "R", ballType: "TAPE", rules: presetRules("CUSTOM", 10), teamA: team("A", "Lion"), teamB: team("B", "Kite"), toss: { winnerTeamId: "A", decision: "BAT" } };
const ev: ScoringEvent[] = [{ kind: "START_INNINGS", strikerId: "A1", nonStrikerId: "A2", bowlerId: "B1" }];
// A1 (u1): 6,6,4,4,6,6 (32 off 6) then wide, then 4,4,6,6 → 52 off 10; ball 9 brings him to 50 (46+... check)
const seq: ScoringEvent[] = [Keypad.runs(6), Keypad.runs(6), Keypad.runs(4), Keypad.runs(4), Keypad.runs(6), Keypad.runs(6)];
ev.push(...seq);
let s = replay(setup, ev);
ev.push({ kind: "SET_BOWLER", bowlerId: bowlerOptions(s).find((o) => o.eligible)!.player.id }, { kind: "SWAP_STRIKE" });
ev.push(Keypad.wide(), Keypad.runs(4), Keypad.runs(4), Keypad.runs(6), Keypad.runs(6));
s = replay(setup, ev);
const r = personalRecords("u1", [{ id: "m", setup, events: ev, startedAt: new Date() }]);
assert.equal(r.bestScore!.runs, 52);
assert.equal(r.bestScore!.balls, 10);
assert.equal(r.bestScore!.notOut, true);
// 32 after 6 balls, 36 (7), 40 (8), 46 (9), 52 (10) → 50 reached on the 10th ball faced (wide not counted)
assert.equal(r.fastestFifty!.balls, 10);
assert.equal(r.mostSixes!.sixes, 6);
assert.equal(r.longestInnings!.balls, 10);
assert.equal(r.bestBowling, null);
assert.equal(r.matches, 1);
assert.equal(r.totals.runs, 52);
assert.equal(r.totals.balls, 10);
assert.equal(r.totals.sixes, 6);
assert.equal(r.totals.fours, 4);
assert.equal(r.totals.outs, 0);
assert.equal(personalRecords("nobody", [{ id: "m", setup, events: ev, startedAt: new Date() }]).matches, 0);
console.log("records: all assertions passed ✔");
