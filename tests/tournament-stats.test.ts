import assert from "node:assert/strict";
import { computeTournamentStats } from "../lib/tournament-stats";
import { presetRules, Keypad, type MatchSetup, type ScoringEvent } from "../lib/scoring-engine";

const team = (id: string, name: string) => ({ id, name, shortName: id, players: Array.from({ length: 11 }, (_, i) => ({ id: `${id}${i + 1}`, name: `${name} ${i + 1}` })) });
const setup = (matchId: string): MatchSetup => ({ matchId, title: `Match ${matchId}`, ballType: "TAPE", rules: presetRules("CUSTOM", 2), teamA: team("A", "Lion"), teamB: team("B", "Kite"), toss: { winnerTeamId: "A", decision: "BAT" } });

// Innings 1: A1 faces 12 balls → 4,6,1(→A2) ... ; built by hand to pin the ICC rules
const ev: ScoringEvent[] = [
  { kind: "START_INNINGS", strikerId: "A1", nonStrikerId: "A2", bowlerId: "B1" },
  Keypad.runs(4), Keypad.runs(6), Keypad.wide(), Keypad.noBall(0), Keypad.bye(2), Keypad.runs(0), Keypad.runs(4), Keypad.runs(0),
  { kind: "SET_BOWLER", bowlerId: "B2" },
  Keypad.runs(0), Keypad.runs(0), Keypad.runs(0), Keypad.runs(0), Keypad.runs(0), Keypad.wicket("BOWLED", "A2", "A3"),
  { kind: "START_INNINGS", strikerId: "B1", nonStrikerId: "B2", bowlerId: "A1" },
  Keypad.runs(1), Keypad.runs(1), Keypad.runs(1), Keypad.runs(1), Keypad.runs(1), Keypad.runs(1),
  { kind: "SET_BOWLER", bowlerId: "A2" },
  Keypad.wicket("CAUGHT", "B2", "B3", "A5"), Keypad.runs(0), Keypad.runs(0), Keypad.runs(0), Keypad.runs(0), Keypad.runs(0),
];

const rows = [
  { id: "m1", status: "COMPLETED", setup: setup("m1"), events: ev },
  { id: "m2", status: "RESET", setup: setup("m2"), events: ev }, // reset matches are ignored
];
import { replay } from "../lib/scoring-engine";
const chk = replay(setup("x"), ev);
assert.equal(chk.phase, "COMPLETED", `match should finish (${chk.phase})`);
const s = computeTournamentStats(rows);
const p = (key: string) => s.players.find((x) => x.key === key)!;
const a1 = p("n:lion|lion 1");
// Bye counts as a ball faced, no-ball counts, wide does not: 4,6,nb,bye,0,4,0 = 7 balls, 14 runs
assert.equal(a1.balls, 7);
assert.equal(a1.runs, 14);
assert.equal(s.matchesCounted, 1, "reset match excluded");
// B1 bowled: 4,6,wd(1),nb(1),bye(not charged),0,4,0 → 16 conceded
const b1 = p("n:kite|kite 1");
assert.equal(b1.conceded, 16);
// B2: maiden + bowled wicket
const b2 = p("n:kite|kite 2");
assert.equal(b2.wickets, 1);
assert.equal(b2.maidens, 1);
// Catch credited to the fielder
assert.equal(p("n:lion|lion 5").catches, 1);
// Fantasy: B2 = XI 4 + wicket 25 + bowled bonus 8 + maiden 12 + 6 dots (the wicket ball is a dot) + 3 runs batting
const b2pts = b2.pointsByMatch[0];
assert.equal(b2pts.points, 4 + 25 + 8 + 12 + 6 + 3);
assert.equal(b2pts.parts.bowling, 25 + 8 + 12 + 6);
// Leaderboards present
assert.ok(s.categories.find((c) => c.id === "runs")!.rows[0]);
console.log("tournament-stats: all assertions passed ✔");
