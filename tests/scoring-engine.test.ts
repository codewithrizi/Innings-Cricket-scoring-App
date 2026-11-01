import assert from "node:assert/strict";
import {
  Keypad,
  presetRules,
  replay,
  scoreboard,
  undoLastBall,
  type MatchSetup,
  type ScoringEvent,
} from "../lib/scoring-engine";

const mk = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i + 1}`, name: `${prefix.toUpperCase()} Player ${i + 1}` }));

const setup: MatchSetup = {
  matchId: "t1",
  title: "Test",
  rules: presetRules("CUSTOM", 2, { playersPerSide: 4, maxOversPerBowler: 1 }),
  teamA: { id: "A", name: "Lahore Tigers", shortName: "LT", players: mk("a", 4) },
  teamB: { id: "B", name: "Karachi Kings", shortName: "KK", players: mk("b", 4) },
  toss: { winnerTeamId: "A", decision: "BAT" },
};

let ev: ScoringEvent[] = [{ kind: "START_INNINGS", strikerId: "a1", nonStrikerId: "a2", bowlerId: "b1" }];
const push = (e: ScoringEvent) => {
  ev = [...ev, e];
  return replay(setup, ev);
};

// Single rotates strike
let s = push(Keypad.runs(1));
assert.equal(scoreboard(s).striker?.id, "a2");
// Four keeps strike
s = push(Keypad.runs(4));
assert.equal(scoreboard(s).striker?.id, "a2");
assert.equal(s.innings[0].runs, 5);
// Wide: +1, not legal
s = push(Keypad.wide());
assert.equal(s.innings[0].runs, 6);
assert.equal(s.innings[0].legalBalls, 2);
// No ball +2 bat runs → free hit
s = push(Keypad.noBall(2));
assert.equal(s.innings[0].runs, 9);
assert.equal(s.innings[0].freeHitPending, true);
// Bowled on free hit is rejected
assert.throws(() => push(Keypad.wicket("BOWLED", "a2", "a3")));
ev = ev.slice(0, -1);
s = replay(setup, ev);
// Dot, dot, dot completes over (balls 3..6)
s = push(Keypad.runs(0));
assert.equal(s.innings[0].freeHitPending, false);
s = push(Keypad.runs(0));
s = push(Keypad.runs(0));
s = push(Keypad.runs(0));
assert.equal(s.innings[0].legalBalls, 6);
assert.equal(s.phase, "AWAITING_BOWLER");
// strike swapped at over end: a2 was striker → now a1
assert.equal(scoreboard(s).striker?.id, "a1");
// Same bowler can't bowl consecutive
assert.throws(() => push({ kind: "SET_BOWLER", bowlerId: "b1" }));
ev = ev.slice(0, -1);
s = push({ kind: "SET_BOWLER", bowlerId: "b2" });
assert.equal(s.phase, "IN_PLAY");
// Wicket caught → new batter on strike
s = push(Keypad.wicket("CAUGHT", "a1", "a3", "b3"));
assert.equal(s.innings[0].wickets, 1);
assert.equal(scoreboard(s).striker?.id, "a3");
assert.equal(s.innings[0].bowlers["b2"].wickets, 1);

// Undo restores exactly
const before = replay(setup, ev.slice(0, -1));
const undone = replay(setup, undoLastBall(ev));
assert.deepEqual(undone.innings, before.innings);

// Undo after over-ending ball also removes the SET_BOWLER that followed
const ev2 = undoLastBall(undoLastBall(ev));
const s2 = replay(setup, ev2);
assert.equal(s2.phase, "IN_PLAY");
assert.equal(s2.innings[0].legalBalls, 5);
assert.equal(s2.innings[0].bowlerId, "b1");

// All out ends innings (4 players → 3 wickets)
s = push(Keypad.wicket("BOWLED", "a3", "a4"));
s = push(Keypad.wicket("BOWLED", "a4", null));
assert.equal(s.innings[0].isComplete, true);
assert.equal(s.innings[0].completionReason, "ALL_OUT");
assert.equal(s.phase, "INNINGS_BREAK");
assert.equal(s.innings[1].target, s.innings[0].runs + 1);

// Chase
s = push({ kind: "START_INNINGS", strikerId: "b1", nonStrikerId: "b2", bowlerId: "a1" });
assert.equal(s.phase, "IN_PLAY");
s = push(Keypad.runs(6));
s = push(Keypad.runs(4));
assert.equal(s.phase, "COMPLETED");
assert.equal(s.result?.winnerTeamId, "B");
assert.match(s.result!.summary, /Karachi Kings won by 3 wickets/);

console.log("scoring-engine: all assertions passed ✔");
