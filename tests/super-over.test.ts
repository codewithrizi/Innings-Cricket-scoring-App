import assert from "node:assert/strict";
import { Keypad, presetRules, replay, undoLastBall, type MatchSetup, type ScoringEvent } from "../lib/scoring-engine";
import { winProbability } from "../lib/win-predictor";

const team = (id: string) => ({ id, name: `Team ${id}`, shortName: id, players: Array.from({ length: 4 }, (_, i) => ({ id: `${id}${i + 1}`, name: `${id} Player ${i + 1}` })) });
const setup: MatchSetup = { matchId: "so", title: "SO", rules: presetRules("CUSTOM", 1, { playersPerSide: 4, maxOversPerBowler: 1 }), teamA: team("A"), teamB: team("B"), toss: { winnerTeamId: "A", decision: "BAT" } };

let ev: ScoringEvent[] = [{ kind: "START_INNINGS", strikerId: "A1", nonStrikerId: "A2", bowlerId: "B1" }];
const push = (e: ScoringEvent) => (ev = [...ev, e], replay(setup, ev));
const over = (runs: (0 | 1 | 2 | 4 | 6)[]) => { let s = replay(setup, ev); for (const r of runs) s = push(Keypad.runs(r)); return s; };

let s = over([4, 0, 0, 0, 0, 0]); // A: 4/0
assert.equal(s.phase, "INNINGS_BREAK");
s = push({ kind: "START_INNINGS", strikerId: "B1", nonStrikerId: "B2", bowlerId: "A1" });
s = over([2, 2, 0, 0, 0, 0]); // B: 4/0 → tie
assert.equal(s.phase, "TIE_DECISION");
assert.equal(s.result, null);
assert.throws(() => push(Keypad.runs(1)));
ev = ev.slice(0, -1);
const wp = winProbability(replay(setup, ev));
assert.equal(wp.A + wp.B, 100);

// Super over: B (batted second) bats first, 1 over, 2 wickets
s = push({ kind: "SUPER_OVER" });
assert.equal(s.phase, "INNINGS_BREAK");
assert.equal(s.innings[2].battingTeamId, "B");
assert.equal(s.innings[2].isSuperOver, true);
s = push({ kind: "START_INNINGS", strikerId: "B3", nonStrikerId: "B4", bowlerId: "A2" });
s = push(Keypad.runs(6));
s = push(Keypad.wicket("BOWLED", "B3", "B1"));
s = push(Keypad.wicket("BOWLED", "B1", null)); // 2 wickets → super over innings ends
assert.equal(s.innings[2].completionReason, "ALL_OUT");
assert.equal(s.innings[3].battingTeamId, "A");
assert.equal(s.innings[3].target, 7);
s = push({ kind: "START_INNINGS", strikerId: "A3", nonStrikerId: "A4", bowlerId: "B2" });
s = over([4, 2, 0, 0, 0, 0]); // A: 6 → tied again
assert.equal(s.phase, "TIE_DECISION");
// Second super over: A batted second in previous pair → A bats first now
s = push({ kind: "SUPER_OVER" });
assert.equal(s.innings[4].battingTeamId, "A");
s = push({ kind: "START_INNINGS", strikerId: "A1", nonStrikerId: "A2", bowlerId: "B3" });
s = over([1, 0, 0, 0, 0, 0]);
s = push({ kind: "START_INNINGS", strikerId: "B2", nonStrikerId: "B3", bowlerId: "A3" });
s = push(Keypad.runs(4));
assert.equal(s.phase, "COMPLETED");
assert.equal(s.result?.winnerTeamId, "B");
assert.match(s.result!.summary, /won the 2nd Super Over/);

// Undo out of the result back into play
const u = replay(setup, undoLastBall(ev));
assert.equal(u.phase, "IN_PLAY");

// Accept tie path
const tieEv = ev.slice(0, ev.findIndex((e) => e.kind === "SUPER_OVER"));
const t = replay(setup, [...tieEv, { kind: "ACCEPT_TIE" }]);
assert.equal(t.phase, "COMPLETED");
assert.equal(t.result?.type, "TIE");
console.log("super-over: all assertions passed ✔");
