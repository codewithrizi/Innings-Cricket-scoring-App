/** Commentary language — the only part of the app offered in Roman Urdu. */
import type { BallRecord, DeliveryEvent, MatchState } from "./scoring-engine";

export type CommentaryLang = "en" | "roman-ur";

/** Deterministic pick so replays generate identical commentary. */
function pick<T>(arr: readonly T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length];
}

const EN = {
  dot: ["{b} to {s}, no run. Tight line.", "{b} to {s}, defended back to the bowler.", "{b} to {s}, beaten! Dot ball.", "{b} to {s}, straight to the fielder."],
  touch: ["{b} to {s}, just a touch off the bat — one run.", "{b} to {s}, gets bat on it. That's a run.", "{b} to {s}, nicked it — one."],
  one: ["{b} to {s}, worked away for a single.", "{b} to {s}, pushed into the gap, they take one.", "{b} to {s}, quick single, good running."],
  two: ["{b} to {s}, into the deep, they come back for two.", "{b} to {s}, placed well — two runs."],
  three: ["{b} to {s}, chased down just inside the rope — three taken."],
  four: ["{b} to {s}, FOUR! Cracking shot through the covers.", "{b} to {s}, FOUR! Races away to the boundary.", "{b} to {s}, FOUR! Timed to perfection."],
  six: ["{b} to {s}, SIX! That's gone all the way!", "{b} to {s}, SIX! Massive hit into the stands.", "{b} to {s}, SIX! Clean as a whistle."],
  wide: ["{b} to {s}, wide down the leg side.", "{b} to {s}, too wide outside off — umpire signals wide."],
  noball: ["{b} to {s}, NO BALL! Overstepped. Free hit coming up.", "{b} to {s}, no-ball called."],
  bye: ["{b} to {s}, beats everyone — byes."],
  legbye: ["{b} to {s}, off the pads — leg-byes."],
  wicket: {
    BOWLED: ["{b} to {s}, BOWLED HIM! Stumps shattered!", "{b} to {s}, OUT! Through the gate, timber!"],
    CAUGHT: ["{b} to {s}, OUT! Caught{f}! Straight down the fielder's throat.", "{b} to {s}, in the air… and taken{f}! Big wicket."],
    LBW: ["{b} to {s}, OUT! Plumb in front — LBW."],
    RUN_OUT: ["Run out! {o} is short of the crease{f}.", "Direct hit! {o} has to go — run out."],
    STUMPED: ["{b} to {s}, STUMPED{f}! Lightning work behind the stumps."],
    HIT_WICKET: ["{b} to {s}, OUT! Hit wicket — dislodged the bails."],
    NET_CATCH: ["{b} to {s}, OUT! Off the net and taken{f}."],
    RETIRED_OUT: ["{o} retires out."],
    RETIRED_HURT: ["{o} retires hurt."],
    OBSTRUCTING_FIELD: ["{o} is out — obstructing the field."],
    BODY_HIT: ["{b} to {s}, OUT! Hits the body — that's out in the gully!", "{b} to {s}, struck on the body. Gone!"],
    WALL_CATCH: ["{b} to {s}, off the wall and taken one-handed{f}! OUT!", "{b} to {s}, rebounds off the wall — one-hand catch{f}. Out!"],
    SIX_OUT: ["{b} to {s}, huge hit… but it's a SIX — and that's OUT!", "{b} to {s}, cleared everything! Six means out in the gully."],
  },
  overEnd: " End of over {ov}: {team} {r}/{w}.",
  milestone50: " Fifty for {s}! Raises the bat.",
  milestone100: " HUNDRED for {s}! What an innings!",
};

const UR = {
  dot: ["{b} ki ball {s} ko, koi run nahi. Zabardast line!", "{b} se {s}, wapas bowler ki taraf. Dot ball.", "{b} ne {s} ko beat kar diya! Dot."],
  touch: ["{b} se {s}, bat ko chhu gayi — aik run.", "{b} ki ball, {s} ka touch — run mil gaya.", "{b} se {s}, halka sa touch — aik."],
  one: ["{b} se {s}, aik run le liya.", "{b} ki ball, {s} ne gap mein dhakela — single."],
  two: ["{b} se {s}, gehrai mein — do run!", "{b} ki ball, {s} ne do run bhaag liye."],
  three: ["{b} se {s}, rope ke andar roka — teen run."],
  four: ["{b} se {s}, CHAUKA! Kya shot hai!", "{b} ki ball, {s} ka shandaar CHAUKA!", "{b} se {s}, CHAUKA! Gend boundary ki taraf daurti hui."],
  six: ["{b} se {s}, CHAKKA! Gend stadium se bahar!", "{b} ki ball, {s} ka lamba CHAKKA!", "{b} se {s}, CHAKKA! Kamaal kar diya!"],
  wide: ["{b} ki wide ball, leg side pe.", "{b} se wide — umpire ne ishara kar diya."],
  noball: ["{b} se NO BALL! Agli ball free hit hai.", "No ball! {b} ka paon line se bahar."],
  bye: ["{b} se {s}, sab ko beat kar gayi — byes."],
  legbye: ["{b} se {s}, pad se lag ke — leg byes."],
  wicket: {
    BOWLED: ["{b} se {s}, BOWLED! Wicket ura di!", "OUT! {b} ne {s} ki gilliyan bikher deen!"],
    CAUGHT: ["{b} se {s}, OUT! Catch{f}! Bara wicket.", "Hawa mein… aur pakar liya{f}! {s} OUT!"],
    LBW: ["{b} se {s}, OUT! Saaf LBW."],
    RUN_OUT: ["Run out! {o} crease se pehle reh gaya{f}.", "Direct hit! {o} run out."],
    STUMPED: ["{b} se {s}, STUMPED{f}! Bijli ki tezi!"],
    HIT_WICKET: ["{b} se {s}, OUT! Hit wicket."],
    NET_CATCH: ["{b} se {s}, OUT! Net se lag kar catch{f}."],
    RETIRED_OUT: ["{o} retired out."],
    RETIRED_HURT: ["{o} zakhmi ho kar retire."],
    OBSTRUCTING_FIELD: ["{o} out — fielding mein rukawat."],
    BODY_HIT: ["{b} se {s}, ball jism pe lagi — OUT!", "{b} ki ball {s} ke jism pe — gully rule, out!"],
    WALL_CATCH: ["{b} se {s}, deewar se lag kar aik haath ka catch{f}! OUT!", "Deewar se wapas aayi… aik haath se pakar li{f}! {s} out!"],
    SIX_OUT: ["{b} se {s}, CHAKKA… lekin gully mein chakka OUT hai!", "{s} ne bahar maar di — six out!"],
  },
  overEnd: " Over {ov} khatam: {team} {r}/{w}.",
  milestone50: " {s} ki FIFTY! Bat utha diya!",
  milestone100: " {s} ki SENCHURY! Kya innings hai!",
};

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

/**
 * Generate commentary for a ball that has ALREADY been applied to `state`.
 */
export function commentaryFor(state: MatchState, inningsIndex: number, ball: BallRecord, lang: CommentaryLang = "en"): string {
  const T = lang === "roman-ur" ? UR : EN;
  const seed = ball.sequence * 7 + ball.overNumber * 13 + ball.totalRuns;
  const b = short(nameOf(state, inningsIndex, ball.bowlerId));
  const s = short(nameOf(state, inningsIndex, ball.strikerId));
  const fill = (tpl: string, extra: Record<string, string> = {}) =>
    tpl.replace(/\{(\w+)\}/g, (_, k: string) => ({ b, s, ...extra })[k] ?? "");

  let text: string;
  if (ball.isWicket && ball.dismissal) {
    const d: NonNullable<DeliveryEvent["wicket"]> = ball.dismissal;
    const f = d.fielderId ? ` by ${short(nameOf(state, inningsIndex, d.fielderId))}` : "";
    const o = short(nameOf(state, inningsIndex, d.playerOutId));
    text = fill(pick(T.wicket[d.type], seed), { f, o });
  } else if (ball.extra === "WIDE") text = fill(pick(T.wide, seed));
  else if (ball.extra === "NO_BALL") text = fill(pick(T.noball, seed)) + (ball.batRuns > 0 ? ` +${ball.batRuns}` : "");
  else if (ball.extra === "BYE") text = fill(pick(T.bye, seed)) + ` (${ball.extraRuns})`;
  else if (ball.extra === "LEG_BYE") text = fill(pick(T.legbye, seed)) + ` (${ball.extraRuns})`;
  else if (ball.batRuns === 6) text = fill(pick(T.six, seed));
  else if (ball.batRuns === 4) text = fill(pick(T.four, seed));
  else if (ball.batRuns === 3) text = fill(pick(T.three, seed));
  else if (ball.batRuns === 2) text = fill(pick(T.two, seed));
  else if (ball.batRuns === 1) text = fill(pick(state.setup.rules.singleBatter ? T.touch : T.one, seed));
  else if (ball.batRuns === 0) text = fill(pick(T.dot, seed));
  else text = fill("{b} to {s}, " + ball.batRuns + " runs.");

  if (ball.isFreeHit && !ball.isWicket) text = "Free hit: " + text;

  // Milestones (only on the delivery that crossed it)
  const inn = state.innings[inningsIndex];
  const bat = inn.batters[ball.strikerId];
  if (bat && ball.batRuns > 0) {
    const before = bat.runs - ball.batRuns;
    if (before < 100 && bat.runs >= 100) text += fill(T.milestone100);
    else if (before < 50 && bat.runs >= 50) text += fill(T.milestone50);
  }

  if (ball.endsOver) {
    const team = (state.setup.teamA.id === inn.battingTeamId ? state.setup.teamA : state.setup.teamB).shortName;
    const upto = inn.balls.slice(0, ball.sequence);
    const r = upto.reduce((acc, x) => acc + x.totalRuns, 0);
    const w = upto.filter((x) => x.isWicket && x.dismissal?.type !== "RETIRED_HURT").length;
    text += T.overEnd.replace("{ov}", String(ball.overNumber + 1)).replace("{team}", team).replace("{r}", String(r - w * state.setup.rules.local.minusRunsPerWicket)).replace("{w}", String(w));
  }
  return text;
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
