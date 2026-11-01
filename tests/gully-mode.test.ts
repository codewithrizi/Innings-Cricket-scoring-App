import assert from "node:assert/strict";
import { Keypad, gullyPuffRules, replay, scoreboard, undoLastBall, type MatchSetup, type ScoringEvent } from "../lib/scoring-engine";

const team = (id: string, n: number) => ({ id, name: `Team ${id}`, shortName: id, players: Array.from({ length: n }, (_, i) => ({ id: `${id}${i + 1}`, name: `${id} Player ${i + 1}` })) });

// 3 vs 3 players (different sizes are allowed per team), 2 overs
const setup: MatchSetup = {
  matchId: "g1",
  title: "Gully",
  rules: gullyPuffRules(2, 9),
  teamA: team("A", 3),
  teamB: team("B", 4),
  toss: { winnerTeamId: "A", decision: "BAT" },
};

let ev: ScoringEvent[] = [{ kind: "START_INNINGS", strikerId: "A1", bowlerId: "B1" }];
const push = (e: ScoringEvent) => (ev = [...ev, e], replay(setup, ev));

let s = replay(setup, ev);
assert.equal(s.phase, "IN_PLAY");
assert.equal(scoreboard(s).nonStriker, null);

// Touch = 1 run, strike does NOT rotate
s = push(Keypad.runs(1));
assert.equal(s.innings[0].runs, 1);
assert.equal(scoreboard(s).striker?.id, "A1");
// Four allowed
s = push(Keypad.runs(4));
assert.equal(s.innings[0].runs, 5);
// Wide scores
s = push(Keypad.wide());
assert.equal(s.innings[0].runs, 6);
// 2 runs don't exist in gully
assert.throws(() => push(Keypad.runs(2)));
ev = ev.slice(0, -1);
// Swap strike is rejected
assert.throws(() => push({ kind: "SWAP_STRIKE" }));
ev = ev.slice(0, -1);
// Six = OUT, no runs, next batter comes in alone
s = push(Keypad.sixOut("A1", "A2"));
assert.equal(s.innings[0].runs, 6);
assert.equal(s.innings[0].wickets, 1);
assert.equal(scoreboard(s).striker?.id, "A2");
assert.equal(s.innings[0].balls.at(-1)?.label, "6W");
assert.equal(s.innings[0].batters["A1"].dismissal, "hit six (out) b B Player 1");
// Body hit & wall catch are out; bowler credited
s = push(Keypad.wicket("BODY_HIT", "A2", "A3"));
assert.equal(s.innings[0].bowlers["B1"].wickets, 2); // six-out + body hit
// Over ends (4 legal balls so far: 1,4,six-out,body-hit → need 2 more)
s = push(Keypad.runs(0));
s = push(Keypad.runs(1));
assert.equal(s.phase, "AWAITING_BOWLER");
assert.equal(scoreboard(s).striker?.id, "A3"); // no swap at over end
s = push({ kind: "SET_BOWLER", bowlerId: "B2" });
// Last player out → all out with 3 players = 3 wickets (no last-man restriction)
s = push(Keypad.wicket("WALL_CATCH", "A3", null, "B3"));
assert.equal(s.innings[0].wickets, 3);
assert.equal(s.innings[0].completionReason, "ALL_OUT");
assert.equal(s.phase, "INNINGS_BREAK");

// Undo restores the batter
const u = replay(setup, undoLastBall(ev));
assert.equal(u.innings[0].wickets, 2);
assert.equal(scoreboard(u).striker?.id, "A3");

// Chase with 4 players
s = push({ kind: "START_INNINGS", strikerId: "B1", bowlerId: "A1" });
s = push(Keypad.runs(4));
s = push(Keypad.runs(4));
assert.equal(s.phase, "COMPLETED");
assert.equal(s.result?.winnerTeamId, "B");
assert.match(s.result!.summary, /won by 4 wickets/);

// Gully dismissals are rejected in standard mode
const std: MatchSetup = { ...setup, rules: { ...setup.rules, singleBatter: false, sixIsOut: false } };
assert.throws(() => replay(std, [{ kind: "START_INNINGS", strikerId: "A1", nonStrikerId: "A2", bowlerId: "B1" }, Keypad.wicket("BODY_HIT", "A1", "A3")]));

console.log("gully-mode: all assertions passed ✔");
