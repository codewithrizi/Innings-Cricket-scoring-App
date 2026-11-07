import assert from "node:assert/strict";
import { Keypad, presetRules, replay, type MatchSetup, type ScoringEvent } from "../lib/scoring-engine";
import { winProbability } from "../lib/win-predictor";

const team = (id: string, n: string) => ({ id, name: n, shortName: id, players: Array.from({ length: 11 }, (_, i) => ({ id: `${id}${i + 1}`, name: `${n} ${i + 1}` })) });
const setup: MatchSetup = { matchId: "w", title: "W", ballType: "TAPE", rules: presetRules("CUSTOM", 10), teamA: team("A", "A"), teamB: team("B", "B"), toss: { winnerTeamId: "A", decision: "BAT" } };
const start: ScoringEvent = { kind: "START_INNINGS", strikerId: "A1", nonStrikerId: "A2", bowlerId: "B1" };
const pa = (ev: ScoringEvent[]) => winProbability(replay(setup, ev)).A;

// 1) Early first innings: a hot start must not swing it wildly
const hot = pa([start, Keypad.runs(4), Keypad.runs(6), Keypad.runs(1), Keypad.runs(2)]);
console.log("13 off 4 balls:", hot);
assert.ok(hot >= 52 && hot <= 64, `13 off 4 should be a mild edge, got ${hot}`);
// 2) A dot or two shouldn't flip it
const dots = pa([start, Keypad.runs(0), Keypad.runs(0)]);
console.log("0 off 2 balls:", dots);
assert.ok(dots >= 40 && dots <= 52);
console.log("rain-free sanity ok");

// Build a full first innings of 96 (par-ish for 10 overs tape), then check chase states
import { bowlerOptions } from "../lib/scoring-engine";
function play(ev: ScoringEvent[], balls: number, pattern: (0 | 1 | 2 | 4 | 6)[]) {
  let s = replay(setup, ev);
  for (let i = 0; i < balls; i++) {
    if (s.phase === "AWAITING_BOWLER") ev.push({ kind: "SET_BOWLER", bowlerId: bowlerOptions(s).find((o) => o.eligible)!.player.id });
    ev.push(Keypad.runs(pattern[i % pattern.length]));
    s = replay(setup, ev);
  }
  return s;
}
const ev: ScoringEvent[] = [start];
let s = play(ev, 60, [1, 2, 1, 4, 0, 1, 2, 1, 4, 0]); // 16 per 10 balls → 96
assert.equal(s.phase, "INNINGS_BREAK");
const target = s.innings[0].runs + 1;
console.log("first innings", s.innings[0].runs);
ev.push({ kind: "START_INNINGS", strikerId: "B1", nonStrikerId: "B2", bowlerId: "A1" });
const startChase = winProbability(replay(setup, ev)).B;
console.log("chase start (par target):", startChase);
assert.ok(startChase >= 35 && startChase <= 60);
// on track halfway: 48 off 30
s = play(ev, 30, [1, 2, 1, 4, 0, 1, 2, 1, 4, 0]);
const half = winProbability(s).B;
console.log("48/0 after 5 ov chasing", target, ":", half);
assert.ok(half >= 40 && half <= 65, "on the required rate with all wickets ≈ even");
// need 10 off last over: plausible but against
const tight = play(ev.slice(), 0, [0]);
void tight;
// big fall: same score but 7 wickets down
const ev2 = ev.slice();
let s2 = replay(setup, ev2);
for (let i = 0; i < 7; i++) {
  if (s2.phase === "AWAITING_BOWLER") ev2.push({ kind: "SET_BOWLER", bowlerId: bowlerOptions(s2).find((o) => o.eligible)!.player.id });
  ev2.push(Keypad.wicket("BOWLED", s2.innings[1].strikerId!, `B${i + 3}`));
  s2 = replay(setup, ev2);
}
const collapse = winProbability(s2).B;
console.log("48/7 after ~6 ov:", collapse);
assert.ok(collapse < half - 20, "wickets must cost a lot");
console.log("win-predictor: all assertions passed ✔");
