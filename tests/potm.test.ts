import assert from "node:assert/strict";
import { applyEvent, availableBatters, bowlerOptions, createInitialState, Keypad, presetRules, type MatchSetup, type ScoringEvent } from "../lib/scoring-engine";
import { matchPerformers, playerOfMatch } from "../lib/awards";

const team = (id: string, n: string) => ({ id, name: n, shortName: id, players: Array.from({ length: 11 }, (_, i) => ({ id: `${id}${i + 1}`, name: `${n} ${i + 1}` })) });
const setup: MatchSetup = { matchId: "p", title: "POTM", ballType: "TAPE", rules: presetRules("CUSTOM", 2), teamA: team("A", "Lions"), teamB: team("B", "Kites"), toss: { winnerTeamId: "A", decision: "BAT" } };
// Lions make only 8 runs; Kites' bowler B11 takes 3 wickets, but Kites... we make Kites lose by scoring less
const plan: ScoringEvent[][] = [
  // Lions innings: wickets to B11 (top performer of the match), a few runs
  [Keypad.runs(4), Keypad.runs(4)],
];
let s = createInitialState(setup);
const ev: ScoringEvent[] = [];
const push = (e: ScoringEvent) => {
  s = applyEvent(s, e);
  ev.push(e);
};
push({ kind: "START_INNINGS", strikerId: "A1", nonStrikerId: "A2", bowlerId: "B11" });
for (const e of plan[0]) push(e);
for (let i = 0; i < 3; i++) push(Keypad.wicket("BOWLED", s.innings[0].strikerId!, availableBatters(s)[0].id, null));
push(Keypad.runs(0));
push({ kind: "SET_BOWLER", bowlerId: bowlerOptions(s).find((o) => o.eligible)!.player.id });
for (let i = 0; i < 6; i++) push(Keypad.runs(0));
// Lions 8/3 in 2 overs. Kites chase and fall short: 6 runs
push({ kind: "START_INNINGS", strikerId: "B1", nonStrikerId: "B2", bowlerId: "A11" });
for (let i = 0; i < 6; i++) push(Keypad.runs(1));
push({ kind: "SET_BOWLER", bowlerId: bowlerOptions(s).find((o) => o.eligible)!.player.id });
for (let i = 0; i < 6; i++) push(Keypad.runs(0));
assert.equal(s.phase, "COMPLETED");
assert.match(s.result!.summary, /Lions won/);
const row = { id: "p", status: "COMPLETED", setup, events: ev };
const all = matchPerformers(row);
assert.ok(all.length > 0);
assert.ok(all.every((a) => a.team === "Lions"), "only winning team players");
assert.equal(playerOfMatch(row)!.team, "Lions");
console.log("potm: all assertions passed ✔", playerOfMatch(row)!.name);
