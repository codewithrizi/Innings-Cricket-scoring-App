/** Commentary language — the only part of the app offered in Roman Urdu. */
import type { BallRecord, DeliveryEvent, InningsState, MatchState } from "./scoring-engine";

export type CommentaryLang = "en" | "roman-ur";

/** Deterministic pick so replays generate identical commentary. */
function pick<T>(arr: readonly T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length];
}

type WicketKey = NonNullable<DeliveryEvent["wicket"]>["type"];

interface Phrasebook {
  dot: string[];
  dotPressure: string[];
  touch: string[];
  one: string[];
  two: string[];
  three: string[];
  four: string[];
  six: string[];
  wide: string[];
  noball: string[];
  bye: string[];
  legbye: string[];
  wicket: Record<WicketKey, string[]>;
  // Context lines (appended after the ball description)
  backToBack4: string;
  backToBack6: string;
  threeBoundaries: string;
  freeHit: string;
  freeHitWasted: string;
  twoInTwo: string;
  hatTrick: string;
  fifty: string;
  hundred: string;
  partnership50: string;
  partnership100: string;
  duck: string;
  goldenDuck: string;
  needRuns: string;
  needOne: string;
  scoresLevel: string;
  winningRuns: string;
  wonBy: string;
  bigOver: string;
  maidenOver: string;
  overHead: string;
}

const EN: Phrasebook = {
  dot: [
    "{b} to {s}, no run. Good length, defended solidly.",
    "{b} to {s}, beaten outside off! Lovely delivery.",
    "{b} to {s}, straight to the fielder at cover. No run.",
    "{b} to {s}, full and straight, blocked back down the pitch.",
    "{b} to {s}, short ball, ducks underneath it.",
    "{b} to {s}, tries to work it to leg, gets a leading edge. Dot.",
    "{b} to {s}, left alone outside off stump.",
  ],
  dotPressure: [
    "{b} to {s}, another dot. The pressure is building.",
    "{b} to {s}, no run again. {s} is struggling to get it away.",
    "{b} to {s}, dot ball. Tight bowling from {b}.",
  ],
  touch: [
    "{b} to {s}, just a touch off the bat, one run.",
    "{b} to {s}, gets bat on it. That's a run.",
    "{b} to {s}, a thin nick, and that counts as one.",
    "{b} to {s}, dabbed with soft hands. One run.",
  ],
  one: [
    "{b} to {s}, worked off the pads to square leg for a single.",
    "{b} to {s}, pushed into the gap at cover, they take one.",
    "{b} to {s}, quick single to mid-on, good running.",
    "{b} to {s}, dropped at their feet and they scamper through.",
    "{b} to {s}, punched down to long-on for one.",
    "{b} to {s}, tucked behind square for a single.",
  ],
  two: [
    "{b} to {s}, driven into the deep, they come back for two.",
    "{b} to {s}, placed between the fielders. Two runs.",
    "{b} to {s}, pulled to deep midwicket, comfortable two.",
    "{b} to {s}, excellent running between the wickets, two taken.",
  ],
  three: [
    "{b} to {s}, chased down just inside the rope. Three taken.",
    "{b} to {s}, into the gap at long-off, they run hard for three.",
  ],
  four: [
    "{b} to {s}, FOUR! Cracking cover drive, no need to run.",
    "{b} to {s}, FOUR! Pulled hard through midwicket.",
    "{b} to {s}, FOUR! Timed to perfection, races to the rope.",
    "{b} to {s}, FOUR! Cut away fiercely past point.",
    "{b} to {s}, FOUR! Flicked off the pads, fine leg had no chance.",
    "{b} to {s}, FOUR! Straight past the bowler, what a shot.",
    "{b} to {s}, FOUR! Edged, but it flies past the keeper.",
  ],
  six: [
    "{b} to {s}, SIX! Launched over long-on, that's huge.",
    "{b} to {s}, SIX! Picked up and dispatched over midwicket.",
    "{b} to {s}, SIX! Straight down the ground, clean strike.",
    "{b} to {s}, SIX! Gets under it and clears the rope easily.",
    "{b} to {s}, SIX! Steps out and deposits it into the crowd.",
    "{b} to {s}, SIX! Slog sweep, and it's gone all the way.",
  ],
  wide: [
    "{b} to {s}, wide down the leg side.",
    "{b} to {s}, too wide outside off. The umpire signals wide.",
    "{b} to {s}, slips out of the hand, called wide.",
    "{b} to {s}, bouncer over the head. That's a wide.",
  ],
  noball: [
    "{b} to {s}, NO BALL! Overstepped. Free hit coming up.",
    "{b} to {s}, no-ball called for the front foot. Free hit next.",
    "{b} to {s}, high full toss above the waist, no-ball.",
  ],
  bye: ["{b} to {s}, beats the bat and the keeper. Byes.", "{b} to {s}, keeper can't gather it cleanly, they run byes."],
  legbye: ["{b} to {s}, off the pads, they scamper leg byes.", "{b} to {s}, strikes the thigh pad and rolls away. Leg byes."],
  wicket: {
    BOWLED: [
      "{b} to {s}, BOWLED HIM! Stumps shattered!",
      "{b} to {s}, OUT! Through the gate and hits the timber!",
      "{b} to {s}, BOWLED! Plays all around it, off stump goes cartwheeling.",
    ],
    CAUGHT: [
      "{b} to {s}, OUT! Caught{f}! Straight down the fielder's throat.",
      "{b} to {s}, up in the air… and taken{f}! Big wicket.",
      "{b} to {s}, OUT! Edged and caught{f}. The bowler is delighted.",
      "{b} to {s}, OUT! Mistimed, and{f} holds on well.",
    ],
    LBW: ["{b} to {s}, OUT! Plumb in front, LBW.", "{b} to {s}, big appeal… and the finger goes up! LBW."],
    RUN_OUT: ["Run out! {o} is short of the crease{f}.", "Direct hit! {o} has to go, run out{f}.", "Terrible mix-up and {o} is run out{f}."],
    STUMPED: ["{b} to {s}, STUMPED{f}! Lightning work behind the stumps.", "{b} to {s}, down the track, misses, and stumped{f}!"],
    HIT_WICKET: ["{b} to {s}, OUT! Hit wicket, knocks the bails off with the bat."],
    NET_CATCH: ["{b} to {s}, OUT! Off the net and taken{f}."],
    RETIRED_OUT: ["{o} retires out."],
    RETIRED_HURT: ["{o} retires hurt and walks off."],
    OBSTRUCTING_FIELD: ["{o} is out, obstructing the field."],
    BODY_HIT: ["{b} to {s}, OUT! Hits the body, and that's out in the gully!", "{b} to {s}, struck on the body. Gone!"],
    WALL_CATCH: ["{b} to {s}, off the wall and taken one-handed{f}! OUT!", "{b} to {s}, rebounds off the wall, one-hand catch{f}. Out!"],
    SIX_OUT: ["{b} to {s}, huge hit… but it's a SIX, and that's OUT!", "{b} to {s}, cleared everything! Six means out in the gully."],
  },
  backToBack4: "Back-to-back boundaries!",
  backToBack6: "Back-to-back sixes!",
  threeBoundaries: "{n} boundaries in the over, {b} under attack.",
  freeHit: "Free hit.",
  freeHitWasted: "Free hit wasted.",
  twoInTwo: "Two in two! {b} is on a hat-trick.",
  hatTrick: "HAT-TRICK for {b}! Three in three!",
  fifty: "FIFTY for {s}! Raises the bat to the dugout.",
  hundred: "HUNDRED for {s}! What an innings!",
  partnership50: "The partnership passes 50.",
  partnership100: "Century partnership!",
  duck: "Out for a duck.",
  goldenDuck: "Golden duck, first ball!",
  needRuns: "{team} need {r} from {bl} balls.",
  needOne: "Scores level! One run to win.",
  scoresLevel: "Scores are level.",
  winningRuns: "That's the winning run! {team} win!",
  wonBy: "{team} win!",
  bigOver: "Big over: {r} runs from it.",
  maidenOver: "Maiden over from {b}!",
  overHead: "End of over {ov}",
};

const UR: Phrasebook = {
  dot: [
    "{b} ki ball {s} ko, koi run nahi. Achi length, mazbooti se roka.",
    "{b} ne {s} ko beat kar diya! Kamaal ki ball.",
    "{b} se {s}, seedha cover fielder ke paas. Dot ball.",
    "{b} se {s}, full aur seedhi ball, wapas pitch par block.",
    "{b} se {s}, bouncer, {s} neeche jhuk gaya.",
    "{b} se {s}, off stump ke bahar chhor di.",
    "{b} ki ball, {s} gap nahi dhoond saka. Dot.",
  ],
  dotPressure: [
    "{b} se {s}, phir dot ball. Pressure barh raha hai!",
    "{b} se {s}, koi run nahi. {s} ko run lene mein mushkil ho rahi hai.",
    "{b} ki tight bowling, aik aur dot.",
  ],
  touch: [
    "{b} se {s}, bat ko chhu gayi, aik run.",
    "{b} ki ball, {s} ka touch, run mil gaya.",
    "{b} se {s}, halka sa nick, aik run.",
    "{b} se {s}, naram haathon se khela. Aik.",
  ],
  one: [
    "{b} se {s}, pad se square leg ki taraf, aik run.",
    "{b} ki ball, {s} ne cover ke gap mein dhakela, single.",
    "{b} se {s}, mid-on ki taraf tez single. Achi running.",
    "{b} se {s}, paon ke paas khela aur daur gaye.",
    "{b} se {s}, long-on ki taraf, aik run.",
  ],
  two: [
    "{b} se {s}, gehrai mein drive, do run!",
    "{b} ki ball, fielders ke darmiyan, do run.",
    "{b} se {s}, deep midwicket ki taraf pull, aram se do.",
    "{b} se {s}, shandaar running, do run.",
  ],
  three: ["{b} se {s}, rope ke andar roka, teen run.", "{b} se {s}, long-off ke gap mein, teen run bhaag liye."],
  four: [
    "{b} se {s}, CHAUKA! Shandaar cover drive!",
    "{b} se {s}, CHAUKA! Midwicket ke beech se zordar pull.",
    "{b} ki ball, {s} ka CHAUKA! Perfect timing.",
    "{b} se {s}, CHAUKA! Point ke paas se kaat diya.",
    "{b} se {s}, CHAUKA! Pad se flick, fine leg tak koi nahi.",
    "{b} se {s}, CHAUKA! Bowler ke saath se seedha boundary.",
  ],
  six: [
    "{b} se {s}, CHAKKA! Long-on ke upar se, bohat lamba!",
    "{b} ki ball, {s} ka zordar CHAKKA midwicket ke upar!",
    "{b} se {s}, CHAKKA! Seedha ground ke bahar.",
    "{b} se {s}, CHAKKA! Aage barh kar crowd mein pohncha diya.",
    "{b} se {s}, CHAKKA! Kamaal kar diya!",
  ],
  wide: ["{b} ki wide ball, leg side par.", "{b} se wide, umpire ne ishara kar diya.", "{b} ke haath se phisal gayi, wide.", "Sar ke upar se bouncer, wide!"],
  noball: ["{b} se NO BALL! Paon line se bahar. Agli ball free hit.", "No ball! {b} ka front foot. Free hit aa rahi hai.", "Kamar se upar full toss, no ball!"],
  bye: ["{b} se {s}, bat aur keeper dono beat, byes.", "Keeper se ball nikal gayi, byes ka run."],
  legbye: ["{b} se {s}, pad se lag ke leg byes.", "Thigh pad par lagi aur door chali gayi, leg byes."],
  wicket: {
    BOWLED: ["{b} se {s}, BOWLED! Wicket ura di!", "OUT! {b} ne {s} ki gilliyan bikher deen!", "{b} se {s}, BOWLED! Off stump hawa mein!"],
    CAUGHT: ["{b} se {s}, OUT! Catch{f}! Bara wicket.", "Hawa mein… aur pakar liya{f}! {s} OUT!", "{b} se {s}, edge laga aur catch{f}! Bowler bohat khush."],
    LBW: ["{b} se {s}, OUT! Saaf LBW.", "Zordar appeal… aur ungli upar! {s} LBW."],
    RUN_OUT: ["Run out! {o} crease se pehle reh gaya{f}.", "Direct hit! {o} run out{f}.", "Ghalat faisla, {o} run out{f}."],
    STUMPED: ["{b} se {s}, STUMPED{f}! Bijli ki tezi!", "{s} aage nikla, ball miss, aur stumped{f}!"],
    HIT_WICKET: ["{b} se {s}, OUT! Hit wicket, bat se gilliyan gira deen."],
    NET_CATCH: ["{b} se {s}, OUT! Net se lag kar catch{f}."],
    RETIRED_OUT: ["{o} retired out."],
    RETIRED_HURT: ["{o} zakhmi ho kar retire."],
    OBSTRUCTING_FIELD: ["{o} out, fielding mein rukawat."],
    BODY_HIT: ["{b} se {s}, ball jism par lagi, OUT!", "{b} ki ball {s} ke jism par, gully rule, out!"],
    WALL_CATCH: ["{b} se {s}, deewar se lag kar aik haath ka catch{f}! OUT!", "Deewar se wapas aayi… aik haath se pakar li{f}! {s} out!"],
    SIX_OUT: ["{b} se {s}, CHAKKA… lekin gully mein chakka OUT hai!", "{s} ne bahar maar di, six out!"],
  },
  backToBack4: "Lagataar do chauke!",
  backToBack6: "Lagataar do chakke!",
  threeBoundaries: "Is over mein {n} boundaries, {b} ki pitai ho rahi hai.",
  freeHit: "Free hit.",
  freeHitWasted: "Free hit zaya ho gayi.",
  twoInTwo: "Do balls par do wicket! {b} hat-trick par.",
  hatTrick: "HAT-TRICK! {b} ne lagataar teen wicket le liye!",
  fifty: "{s} ki FIFTY! Bat utha kar salaam.",
  hundred: "{s} ki SENCHURY! Kya innings hai!",
  partnership50: "Partnership 50 se upar.",
  partnership100: "Senchury partnership!",
  duck: "Zero par out.",
  goldenDuck: "Pehli hi ball par zero, golden duck!",
  needRuns: "{team} ko {bl} balls par {r} runs chahiye.",
  needOne: "Score barabar! Jeet ke liye aik run.",
  scoresLevel: "Score barabar ho gaya.",
  winningRuns: "Jeet ka run! {team} jeet gaye!",
  wonBy: "{team} jeet gaye!",
  bigOver: "Bara over: {r} runs.",
  maidenOver: "{b} ka maiden over!",
  overHead: "Over {ov} khatam",
};

function teamOf(state: MatchState, id: string) {
  return state.setup.teamA.id === id ? state.setup.teamA : state.setup.teamB;
}

function nameOf(state: MatchState, inningsIndex: number, id: string | undefined | null): string {
  if (!id) return "";
  const inn = state.innings[inningsIndex];
  return inn.batters[id]?.name ?? inn.bowlers[id]?.name ?? [...state.setup.teamA.players, ...state.setup.teamB.players].find((p) => p.id === id)?.name ?? "";
}

/** Surname for commentary ("Babar Azam" → "Azam"); keeps the full name when the last word isn't a real surname. */
function short(name: string): string {
  const parts = name.trim().split(/\s+/);
  const last = parts[parts.length - 1] ?? name;
  return parts.length > 1 && last.length > 2 && !/\d/.test(last) ? last : name;
}

const NOT_BOWLER_WICKET = new Set<WicketKey>(["RUN_OUT", "RETIRED_OUT", "RETIRED_HURT", "OBSTRUCTING_FIELD"]);
const bowlerCredited = (b: BallRecord) => b.isWicket && !!b.dismissal && !NOT_BOWLER_WICKET.has(b.dismissal.type);
const countsAsWicket = (b: BallRecord) => b.isWicket && b.dismissal?.type !== "RETIRED_HURT";
const bowlerRuns = (b: BallRecord) => (b.extra === "BYE" || b.extra === "LEG_BYE" ? 0 : b.totalRuns);

/** Figures as they stood straight after `upto` (inclusive) — so old balls read correctly. */
interface Snapshot {
  runs: number;
  wickets: number;
  legal: number;
  bat: (id: string) => { runs: number; balls: number; fours: number; sixes: number };
  bowl: (id: string) => { legal: number; runs: number; wickets: number };
  partnership: { runs: number; balls: number };
  overRuns: number;
  overWickets: number;
  overBoundaries: number;
}

function snapshot(state: MatchState, inn: InningsState, upto: number): Snapshot {
  const minus = state.setup.rules.local.minusRunsPerWicket;
  const bats = new Map<string, { runs: number; balls: number; fours: number; sixes: number }>();
  const bowls = new Map<string, { legal: number; runs: number; wickets: number }>();
  let runs = 0;
  let wickets = 0;
  let legal = 0;
  let pRuns = 0;
  let pBalls = 0;
  const over = inn.balls[upto].overNumber;
  let overRuns = 0;
  let overWickets = 0;
  let overBoundaries = 0;
  for (let i = 0; i <= upto; i++) {
    const b = inn.balls[i];
    const bt = bats.get(b.strikerId) ?? { runs: 0, balls: 0, fours: 0, sixes: 0 };
    bt.runs += b.batRuns;
    if (b.extra !== "WIDE") bt.balls += 1;
    if (b.isBoundary && b.batRuns === 4) bt.fours += 1;
    if (b.isBoundary && b.batRuns === 6) bt.sixes += 1;
    bats.set(b.strikerId, bt);
    const bw = bowls.get(b.bowlerId) ?? { legal: 0, runs: 0, wickets: 0 };
    if (b.isLegal) bw.legal += 1;
    bw.runs += bowlerRuns(b);
    if (bowlerCredited(b)) bw.wickets += 1;
    bowls.set(b.bowlerId, bw);
    runs += b.totalRuns;
    if (b.isLegal) legal += 1;
    pRuns += b.totalRuns;
    if (b.isLegal) pBalls += 1;
    if (b.overNumber === over) {
      overRuns += b.totalRuns;
      if (b.isBoundary) overBoundaries += 1;
    }
    if (countsAsWicket(b)) {
      wickets += 1;
      runs -= minus;
      if (b.overNumber === over) overWickets += 1;
      if (i < upto) {
        pRuns = 0;
        pBalls = 0;
      }
    }
  }
  return {
    runs,
    wickets,
    legal,
    bat: (id) => bats.get(id) ?? { runs: 0, balls: 0, fours: 0, sixes: 0 },
    bowl: (id) => bowls.get(id) ?? { legal: 0, runs: 0, wickets: 0 },
    partnership: { runs: pRuns, balls: pBalls },
    overRuns,
    overWickets,
    overBoundaries,
  };
}

function oversText(legal: number, bpo: number): string {
  return `${Math.floor(legal / bpo)}.${legal % bpo}`;
}

function dismissalShort(state: MatchState, idx: number, ball: BallRecord): string {
  const d = ball.dismissal!;
  const bw = short(nameOf(state, idx, ball.bowlerId));
  const fl = d.fielderId ? short(nameOf(state, idx, d.fielderId)) : "";
  switch (d.type) {
    case "BOWLED":
      return `b ${bw}`;
    case "CAUGHT":
      return fl && d.fielderId === ball.bowlerId ? `c & b ${bw}` : fl ? `c ${fl} b ${bw}` : `c ? b ${bw}`;
    case "LBW":
      return `lbw b ${bw}`;
    case "STUMPED":
      return `st ${fl || "?"} b ${bw}`;
    case "RUN_OUT":
      return fl ? `run out (${fl})` : "run out";
    case "HIT_WICKET":
      return `hit wicket b ${bw}`;
    case "NET_CATCH":
      return `c ${fl || "net"} b ${bw}`;
    case "WALL_CATCH":
      return `wall catch ${fl ? fl + " " : ""}b ${bw}`;
    case "BODY_HIT":
      return `body hit b ${bw}`;
    case "SIX_OUT":
      return `six out b ${bw}`;
    case "RETIRED_HURT":
      return "retired hurt";
    case "RETIRED_OUT":
      return "retired out";
    default:
      return "out";
  }
}

export type CommentaryTone = "dot" | "run" | "four" | "six" | "wicket" | "extra";

export interface OverSummary {
  /** 1-based over number that just finished */
  over: number;
  team: string;
  score: string;
  overRuns: number;
  overWickets: number;
  runRate: string;
  /** e.g. "Azam 34 (21)" for each not-out batter at the crease */
  batters: string[];
  /** e.g. "Afridi 3-0-21-1" */
  bowler: string;
  headline: string;
  /** Chase equation, if any */
  equation: string | null;
}

export interface CommentaryEntry {
  /** Main line, e.g. "Afridi to Azam, FOUR! Cracking cover drive." */
  text: string;
  /** Short highlight chips: "Back-to-back boundaries!", "FIFTY for Azam!" */
  highlights: string[];
  /** Stat line: "Azam 34* (21) · Need 25 from 14 balls" */
  note: string | null;
  tone: CommentaryTone;
  /** Present on the ball that ends an over */
  overEnd: OverSummary | null;
}

/**
 * Rich commentary for one ball. Works on the full current state and rebuilds the
 * figures as they were right after this ball, so old balls stay accurate.
 */
export function commentaryEntry(state: MatchState, inningsIndex: number, ball: BallRecord, lang: CommentaryLang = "en"): CommentaryEntry {
  const T = lang === "roman-ur" ? UR : EN;
  const inn = state.innings[inningsIndex];
  const bpo = state.setup.rules.ballsPerOver;
  const at = Math.max(0, inn.balls.indexOf(ball) >= 0 ? inn.balls.indexOf(ball) : ball.sequence - 1);
  const snap = snapshot(state, inn, Math.min(at, inn.balls.length - 1));
  const seed = ball.sequence * 7 + ball.overNumber * 13 + ball.totalRuns + inningsIndex * 31;

  const b = short(nameOf(state, inningsIndex, ball.bowlerId));
  const s = short(nameOf(state, inningsIndex, ball.strikerId));
  const fill = (tpl: string, extra: Record<string, string | number> = {}) =>
    tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(({ b, s, ...extra } as Record<string, string | number>)[k] ?? ""));

  const highlights: string[] = [];
  const notes: string[] = [];
  let tone: CommentaryTone = "dot";
  let text: string;

  // Striker's run of dots (for the "pressure" line)
  let dotsInRow = 0;
  for (let i = at; i >= 0; i--) {
    const x = inn.balls[i];
    if (x.strikerId !== ball.strikerId || x.totalRuns > 0 || !x.isLegal) break;
    dotsInRow++;
  }

  if (ball.isWicket && ball.dismissal) {
    tone = "wicket";
    const d = ball.dismissal;
    const f = d.fielderId ? (lang === "roman-ur" ? ` (${short(nameOf(state, inningsIndex, d.fielderId))})` : ` by ${short(nameOf(state, inningsIndex, d.fielderId))}`) : "";
    const outId = d.playerOutId ?? ball.strikerId;
    const o = short(nameOf(state, inningsIndex, outId));
    text = fill(pick(T.wicket[d.type], seed), { f, o });
    if (d.type !== "RETIRED_HURT") {
      const fig = snap.bat(outId);
      const name = nameOf(state, inningsIndex, outId);
      notes.push(`${name} ${dismissalShort(state, inningsIndex, ball)} ${fig.runs} (${fig.balls})${fig.fours || fig.sixes ? ` · 4s ${fig.fours} · 6s ${fig.sixes}` : ""}`);
      if (fig.runs === 0) highlights.push(fig.balls <= 1 ? T.goldenDuck : T.duck);
      if (bowlerCredited(ball)) {
        const bw = snap.bowl(ball.bowlerId);
        notes.push(`${nameOf(state, inningsIndex, ball.bowlerId)} ${bw.wickets}-${bw.runs} (${oversText(bw.legal, bpo)})`);
        // Hat-trick watch: this bowler's previous deliveries in the innings
        let streak = 0;
        for (let i = at; i >= 0; i--) {
          const x = inn.balls[i];
          if (x.bowlerId !== ball.bowlerId) continue;
          if (!x.isLegal && !x.isWicket) continue;
          if (bowlerCredited(x)) streak++;
          else break;
        }
        if (streak >= 3) highlights.push(fill(T.hatTrick));
        else if (streak === 2) highlights.push(fill(T.twoInTwo));
      }
      const p = snap.partnership;
      if (p.runs >= 20) notes.push(lang === "roman-ur" ? `Partnership ${p.runs} (${p.balls}) khatam` : `Partnership ended at ${p.runs} (${p.balls})`);
    }
  } else if (ball.extra === "WIDE") {
    tone = "extra";
    text = fill(pick(T.wide, seed)) + (ball.extraRuns > 1 ? ` (${ball.extraRuns})` : "");
  } else if (ball.extra === "NO_BALL") {
    tone = "extra";
    text = fill(pick(T.noball, seed));
    if (ball.batRuns === 6) text += ` ${fill(pick(T.six, seed + 1)).replace(/^.*?, /, "")}`;
    else if (ball.batRuns === 4) text += ` ${fill(pick(T.four, seed + 1)).replace(/^.*?, /, "")}`;
    else if (ball.batRuns > 0) text += ` +${ball.batRuns}`;
  } else if (ball.extra === "BYE") {
    tone = "extra";
    text = fill(pick(T.bye, seed)) + ` (${ball.extraRuns})`;
  } else if (ball.extra === "LEG_BYE") {
    tone = "extra";
    text = fill(pick(T.legbye, seed)) + ` (${ball.extraRuns})`;
  } else if (ball.batRuns === 6) {
    tone = "six";
    text = fill(pick(T.six, seed));
  } else if (ball.batRuns === 4) {
    tone = "four";
    text = fill(pick(T.four, seed));
  } else if (ball.batRuns === 3) {
    tone = "run";
    text = fill(pick(T.three, seed));
  } else if (ball.batRuns === 2) {
    tone = "run";
    text = fill(pick(T.two, seed));
  } else if (ball.batRuns === 1) {
    tone = "run";
    text = fill(pick(state.setup.rules.singleBatter ? T.touch : T.one, seed));
  } else if (ball.batRuns === 0) {
    text = fill(pick(dotsInRow >= 3 ? T.dotPressure : T.dot, seed));
    if (ball.isFreeHit) highlights.push(T.freeHitWasted);
  } else {
    tone = "run";
    text = fill("{b} to {s}, " + ball.batRuns + " runs.");
  }

  if (ball.isFreeHit && !ball.isWicket && ball.batRuns > 0) text = `${T.freeHit} ${text}`;

  // Boundary streaks
  if (ball.isBoundary && !ball.isWicket) {
    const prev = [...inn.balls.slice(0, at)].reverse().find((x) => x.isLegal || x.extra === "NO_BALL");
    if (prev && prev.isBoundary && prev.strikerId === ball.strikerId && prev.batRuns === ball.batRuns && !prev.isWicket) {
      highlights.push(ball.batRuns === 6 ? T.backToBack6 : T.backToBack4);
    } else if (snap.overBoundaries >= 3) {
      highlights.push(fill(T.threeBoundaries, { n: snap.overBoundaries }));
    }
  }

  // Batter milestones and running score
  const st = snap.bat(ball.strikerId);
  if (ball.batRuns > 0) {
    const before = st.runs - ball.batRuns;
    if (before < 100 && st.runs >= 100) highlights.push(fill(T.hundred));
    else if (before < 50 && st.runs >= 50) highlights.push(fill(T.fifty));
    if (ball.isBoundary || st.runs >= 25) notes.push(`${nameOf(state, inningsIndex, ball.strikerId)} ${st.runs}* (${st.balls})`);
  }

  // Partnership milestones
  if (!ball.isWicket && ball.totalRuns > 0) {
    const p = snap.partnership;
    const before = p.runs - ball.totalRuns;
    if (before < 100 && p.runs >= 100) highlights.push(T.partnership100);
    else if (before < 50 && p.runs >= 50) highlights.push(T.partnership50);
  }

  // Chase equation / winning moment
  const battingTeam = teamOf(state, inn.battingTeamId);
  let equation: string | null = null;
  if (inn.target != null) {
    const need = inn.target - snap.runs;
    const limit = inn.maxBalls ?? state.setup.rules.oversPerInnings * bpo;
    const left = Math.max(0, limit - snap.legal);
    const isLast = at === inn.balls.length - 1;
    if (need <= 0) {
      highlights.push(isLast && state.result?.winnerTeamId === inn.battingTeamId ? fill(T.winningRuns, { team: battingTeam.name }) : fill(T.wonBy, { team: battingTeam.name }));
    } else if (left > 0) {
      equation = need === 1 ? T.needOne : fill(T.needRuns, { team: battingTeam.shortName, r: need, bl: left });
      notes.push(equation);
    }
  }

  // Over summary
  let overEnd: OverSummary | null = null;
  if (ball.endsOver) {
    const overBalls = inn.balls.slice(0, at + 1).filter((x) => x.overNumber === ball.overNumber);
    const conceded = overBalls.reduce((a, x) => a + bowlerRuns(x), 0);
    const maiden = overBalls.filter((x) => x.isLegal).length >= bpo && conceded === 0 && overBalls.every((x) => x.bowlerId === ball.bowlerId);
    const bw = snap.bowl(ball.bowlerId);
    const bowlerMaidens = (() => {
      // maidens up to this over for this bowler
      let m = 0;
      const byOver = new Map<number, BallRecord[]>();
      for (const x of inn.balls.slice(0, at + 1)) if (x.bowlerId === ball.bowlerId) byOver.set(x.overNumber, [...(byOver.get(x.overNumber) ?? []), x]);
      for (const list of byOver.values()) if (list.filter((x) => x.isLegal).length >= bpo && list.reduce((a, x) => a + bowlerRuns(x), 0) === 0) m++;
      return m;
    })();
    const crease = [ball.strikerId, ball.nonStrikerId]
      .filter((id, i, arr) => id && arr.indexOf(id) === i)
      .filter((id) => {
        // still at the crease after this ball?
        return !inn.balls.slice(0, at + 1).some((x) => countsAsWicket(x) && (x.dismissal?.playerOutId ?? x.strikerId) === id);
      })
      .map((id) => {
        const f = snap.bat(id);
        return `${short(nameOf(state, inningsIndex, id))} ${f.runs} (${f.balls})`;
      });
    const headline = maiden ? fill(T.maidenOver) : snap.overRuns >= 15 ? fill(T.bigOver, { r: snap.overRuns }) : "";
    overEnd = {
      over: ball.overNumber + 1,
      team: battingTeam.shortName,
      score: `${snap.runs}/${snap.wickets}`,
      overRuns: snap.overRuns,
      overWickets: snap.overWickets,
      runRate: snap.legal ? ((snap.runs / snap.legal) * bpo).toFixed(2) : "0.00",
      batters: crease,
      bowler: `${short(nameOf(state, inningsIndex, ball.bowlerId))} ${Math.floor(bw.legal / bpo)}${bw.legal % bpo ? "." + (bw.legal % bpo) : ""}-${bowlerMaidens}-${bw.runs}-${bw.wickets}`,
      headline,
      equation,
    };
  }

  return { text, highlights, note: notes.length ? notes.join(" · ") : null, tone, overEnd };
}

/** Plain-text commentary (kept for share text and older callers). */
export function commentaryFor(state: MatchState, inningsIndex: number, ball: BallRecord, lang: CommentaryLang = "en"): string {
  const e = commentaryEntry(state, inningsIndex, ball, lang);
  return [e.text, ...e.highlights].join(" ");
}

export function overHeading(lang: CommentaryLang, over: number): string {
  return (lang === "roman-ur" ? UR : EN).overHead.replace("{ov}", String(over));
}

/** Short spoken callout for the Web Speech engine. */
export function calloutFor(ball: BallRecord): string {
  if (ball.isWicket && ball.dismissal?.type === "SIX_OUT") return "Six, and out";
  if (ball.isWicket && ball.dismissal?.type === "BODY_HIT") return "Body hit, out";
  if (ball.isWicket && ball.dismissal?.type === "WALL_CATCH") return "Wall catch, out";
  if (ball.isWicket) return "Out, wicket";
  if (ball.extra === "WIDE") return "Wide ball";
  if (ball.extra === "NO_BALL") return ball.batRuns === 4 ? "No ball, four" : ball.batRuns === 6 ? "No ball, six" : "No ball";
  if (ball.extra === "BYE") return `${ball.extraRuns} bye${ball.extraRuns === 1 ? "" : "s"}`;
  if (ball.extra === "LEG_BYE") return `${ball.extraRuns} leg bye${ball.extraRuns === 1 ? "" : "s"}`;
  switch (ball.batRuns) {
    case 0:
      return "Dot ball";
    case 1:
      return "One run";
    case 2:
      return "Two runs";
    case 3:
      return "Three runs";
    case 4:
      return "Four runs";
    case 6:
      return "Six runs";
    default:
      return `${ball.batRuns} runs`;
  }
}
