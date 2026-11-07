import assert from "node:assert/strict";
import { applyEvent, bowlerOptions, createInitialState, Keypad, presetRules, replay, undoLastBall, rainTarget, type MatchSetup, type ScoringEvent, type MatchState } from "../lib/scoring-engine";

const team = (id: string, name: string) => ({ id, name, shortName: id, players: Array.from({ length: 11 }, (_, i) => ({ id: `${id}${i + 1}`, name: `${name} ${i + 1}` })) });
const setup: MatchSetup = { matchId: "r", title: "Rain", ballType: "TAPE", rules: presetRules("CUSTOM", 10), teamA: team("A", "Lion"), teamB: team("B", "Kite"), toss: { winnerTeamId: "A", decision: "BAT" } };

// helper: score `n` legal balls of `runs` each, changing bowler every over
function overs(ev: ScoringEvent[], n: number, runs: 0 | 1 | 2 | 4 | 6, side: "A" | "B") {
  const bowl = side === "A" ? "B" : "A";
  let s = replay(setup, ev);
  for (let i = 0; i < n; i++) {
    if (s.phase === "AWAITING_BOWLER") {
      void bowl;
      ev.push({ kind: "SET_BOWLER", bowlerId: bowlerOptions(s).find((o) => o.eligible)!.player.id });
    }
    ev.push(Keypad.runs(runs));
    s = replay(setup, ev);
  }
  return s;
}

// 1) Full 1st innings of 10 overs, 60 runs (1 per ball)
const ev: ScoringEvent[] = [{ kind: "START_INNINGS", strikerId: "A1", nonStrikerId: "A2", bowlerId: "B1" }];
let s: MatchState = overs(ev, 60, 1, "A");
assert.equal(s.phase, "INNINGS_BREAK");
assert.equal(s.innings[0].runs, 60);

// 2) Rain at the break: chase cut to 5 overs → ARR target 60*5/10 + 1 = 31
assert.equal(rainTarget(s, 5), 31);
ev.push({ kind: "REDUCE_OVERS", overs: 5 });
s = replay(setup, ev);
assert.equal(s.innings[1].maxBalls, 30);
assert.equal(s.innings[1].target, 31);
assert.equal(s.innings[1].revisedTarget, true);

// 3) Chase scores 30 in 5 overs → tie (par 30)
ev.push({ kind: "START_INNINGS", strikerId: "B1", nonStrikerId: "B2", bowlerId: "A1" });
s = overs(ev, 30, 1, "B");
assert.equal(s.phase, "TIE_DECISION", "30 vs revised target 31 is a tie");

// 4) Same but chase reaches 31 → wins
const ev2 = ev.slice(0, ev.length - 1);
ev2.push(Keypad.runs(2));
s = replay(setup, ev2);
assert.equal(s.phase, "COMPLETED");
assert.match(s.result!.summary, /Kite won by .* \(rain rule\)/);

// 5) Chase falls short → batting first wins by par - runs
const ev3 = ev.slice(0, ev.length - 1);
ev3.push(Keypad.runs(0));
s = replay(setup, ev3);
assert.equal(s.phase, "COMPLETED");
assert.equal(s.result!.summary, "Lion won by 1 run (rain rule)");

// 6) Manual target (official DLS sheet) overrides
const ev4: ScoringEvent[] = ev.slice(0, ev.indexOf(ev.find((e) => e.kind === "REDUCE_OVERS")!));
ev4.push({ kind: "REDUCE_OVERS", overs: 5, target: 36 });
s = replay(setup, ev4);
assert.equal(s.innings[1].target, 36);

// 7) Cut during the 1st innings: both sides get 6 overs, target = runs + 1
const ev5: ScoringEvent[] = [{ kind: "START_INNINGS", strikerId: "A1", nonStrikerId: "A2", bowlerId: "B1" }];
s = overs(ev5, 20, 2, "A"); // 3.2 overs, 40 runs
ev5.push({ kind: "REDUCE_OVERS", overs: 6 });
s = overs(ev5, 16, 2, "A"); // to 6 overs
assert.equal(s.phase, "INNINGS_BREAK");
assert.equal(s.innings[1].target, s.innings[0].runs + 1);
assert.equal(s.innings[1].maxBalls, 36);

// 8) Can't cut below balls already bowled, or to more overs
assert.throws(() => applyEvent(replay(setup, ev5.slice(0, 10)), { kind: "REDUCE_OVERS", overs: 0 }));
assert.throws(() => applyEvent(replay(setup, ev5.slice(0, 10)), { kind: "REDUCE_OVERS", overs: 10 }));

// 9) Undo right after a cut removes just the cut
const u = undoLastBall(ev4);
assert.equal(u.length, ev4.length - 1);
assert.equal(replay(setup, u).innings[1].target, 61);

// 10) Normal match unaffected
const plain = createInitialState(setup);
assert.equal(plain.reducedBalls, undefined);
console.log("rain-rule: all assertions passed ✔");
