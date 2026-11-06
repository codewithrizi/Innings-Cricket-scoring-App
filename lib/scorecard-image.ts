/** Full scorecard as one tall image (and PDF page): both innings, batting, bowling, extras, fall of wickets. */
import { BODY, COND, GOLD, badge, fit, type Pic } from "@/lib/poster-bg";
import { economy, formatOvers, strikeRate, type InningsState, type MatchState, type TeamSetup } from "@/lib/scoring-engine";

const W = 1080;
const PAD = 44;
const NAVY = "#0a2a22";
const GREEN = "#006A4E";
const INK = "#10201b";
const GREY = "#62706b";
const LINE = "rgba(0,0,0,.08)";

export interface ScorecardExtras {
  tournament?: string | null;
  potm?: { name: string; line: string } | null;
  logos: Record<string, Pic | null>;
  glyph: Pic | null;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(" ");
  const out: string[] = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width > maxW && cur) {
      out.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) out.push(cur);
  return out;
}

type Ctx = CanvasRenderingContext2D;

/** Draws (or with `dry`, only measures) and returns the height. */
function paint(ctx: Ctx, s: MatchState, x: ScorecardExtras, dry: boolean): number {
  const bpo = s.setup.rules.ballsPerOver;
  const team = (id: string): TeamSetup => (s.setup.teamA.id === id ? s.setup.teamA : s.setup.teamB);
  const R = (fn: () => void) => {
    if (!dry) fn();
  };
  let y = 0;

  // ── header
  const headH = 300;
  R(() => {
    const g = ctx.createLinearGradient(0, 0, W, headH);
    g.addColorStop(0, NAVY);
    g.addColorStop(1, GREEN);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, headH);
    ctx.fillStyle = "rgba(255,255,255,.7)";
    ctx.font = `700 24px ${BODY}`;
    ctx.textAlign = "left";
    ctx.fillText((x.tournament ? `${x.tournament} · ` : "") + "SCORECARD", PAD, 58);
    ctx.fillStyle = "#fff";
    fit(ctx, s.setup.title, W - PAD * 2, 46, BODY, 800);
    ctx.fillText(s.setup.title, PAD, 110);
    // two teams with scores
    const main = s.innings.filter((i) => !i.isSuperOver);
    [s.setup.teamA, s.setup.teamB].forEach((t, k) => {
      const cy = 170 + k * 70;
      badge(ctx, x.logos[t.id] ?? null, t.shortName, t.color || (k ? "#c0392b" : GREEN), PAD + 26, cy, 26);
      ctx.fillStyle = "#fff";
      ctx.textAlign = "left";
      fit(ctx, t.name, 560, 34, BODY, 800);
      ctx.fillText(t.name, PAD + 70, cy + 12);
      const inn = main.find((i) => i.battingTeamId === t.id);
      ctx.textAlign = "right";
      ctx.font = `800 46px ${COND}`;
      ctx.fillText(inn ? `${inn.runs}/${inn.wickets}` : "—", W - PAD - 130, cy + 16);
      ctx.fillStyle = "rgba(255,255,255,.65)";
      ctx.font = `600 24px ${BODY}`;
      ctx.fillText(inn ? `(${formatOvers(inn.legalBalls, bpo)} ov)` : "", W - PAD, cy + 12);
    });
  });
  y = headH;

  // result + POTM strip
  const strip = (text: string, bg: string, color: string, icon?: string) => {
    R(() => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, y, W, 72);
      ctx.fillStyle = color;
      ctx.textAlign = "left";
      fit(ctx, `${icon ?? ""}${text}`, W - PAD * 2, 30, BODY, 800);
      ctx.fillText(`${icon ?? ""}${text}`, PAD, y + 47);
    });
    y += 72;
  };
  strip(s.result?.summary ?? "Match in progress", "#e7f4ee", GREEN);
  if (x.potm) strip(`Player of the Match: ${x.potm.name} — ${x.potm.line}`, "#fff6d8", "#7a5a00", "⭐ ");

  // ── innings
  const cols = [W - PAD - 420, W - PAD - 330, W - PAD - 240, W - PAD - 160, W - PAD]; // right edges for R B 4s 6s SR
  const bcols = [W - PAD - 400, W - PAD - 310, W - PAD - 220, W - PAD - 130, W - PAD]; // O M R W Econ
  for (const inn of s.innings as InningsState[]) {
    const batters = Object.values(inn.batters).sort((a, b) => a.orderIndex - b.orderIndex);
    if (!batters.length) continue;
    const t = team(inn.battingTeamId);
    y += 24;
    R(() => {
      ctx.fillStyle = NAVY;
      ctx.fillRect(0, y, W, 76);
      ctx.fillStyle = "#fff";
      ctx.textAlign = "left";
      fit(ctx, `${t.name}${inn.isSuperOver ? " · Super Over" : ""}`, W - PAD * 2 - 260, 32, BODY, 800);
      ctx.fillText(`${t.name}${inn.isSuperOver ? " · Super Over" : ""}`, PAD, y + 50);
      ctx.textAlign = "right";
      ctx.font = `800 38px ${COND}`;
      ctx.fillText(`${inn.runs}/${inn.wickets}  (${formatOvers(inn.legalBalls, bpo)})`, W - PAD, y + 52);
    });
    y += 76;
    const head = (labels: string[], rights: number[], first: string) => {
      R(() => {
        ctx.fillStyle = "#f2f5f4";
        ctx.fillRect(0, y, W, 48);
        ctx.fillStyle = GREY;
        ctx.font = `700 22px ${BODY}`;
        ctx.textAlign = "left";
        ctx.fillText(first, PAD, y + 32);
        ctx.textAlign = "right";
        labels.forEach((l, i) => ctx.fillText(l, rights[i], y + 32));
      });
      y += 48;
    };
    head(["R", "B", "4s", "6s", "SR"], cols, "Batter");
    for (const b of batters) {
      R(() => {
        ctx.textAlign = "left";
        ctx.fillStyle = INK;
        fit(ctx, b.name, cols[0] - PAD - 90, 28, BODY, 700);
        ctx.fillText(b.name, PAD, y + 38);
        ctx.fillStyle = GREY;
        const dis = b.dismissal ?? (b.isRetired ? "retired" : "not out");
        fit(ctx, dis, cols[0] - PAD - 90, 21, BODY, 500);
        ctx.fillText(dis, PAD, y + 68);
        ctx.textAlign = "right";
        ctx.fillStyle = INK;
        ctx.font = `800 30px ${BODY}`;
        ctx.fillText(`${b.runs}${!b.isOut && !b.isRetired ? "*" : ""}`, cols[0], y + 50);
        ctx.fillStyle = GREY;
        ctx.font = `500 26px ${BODY}`;
        [b.balls, b.fours, b.sixes, strikeRate(b.runs, b.balls).toFixed(1)].forEach((v, i) => ctx.fillText(String(v), cols[i + 1], y + 50));
        ctx.fillStyle = LINE;
        ctx.fillRect(PAD, y + 86, W - PAD * 2, 2);
      });
      y += 88;
    }
    const ex = inn.extras;
    const extras = ex.wides + ex.noBalls + ex.byes + ex.legByes + ex.penalty;
    const row = (label: string, value: string, bold = false) => {
      R(() => {
        ctx.textAlign = "left";
        ctx.fillStyle = bold ? INK : GREY;
        ctx.font = `${bold ? 800 : 600} 26px ${BODY}`;
        ctx.fillText(label, PAD, y + 40);
        ctx.textAlign = "right";
        ctx.fillStyle = INK;
        ctx.font = `${bold ? 800 : 600} 26px ${BODY}`;
        ctx.fillText(value, W - PAD, y + 40);
        ctx.fillStyle = LINE;
        ctx.fillRect(PAD, y + 62, W - PAD * 2, 2);
      });
      y += 64;
    };
    row("Extras", `${extras}  (wd ${ex.wides}, nb ${ex.noBalls}, b ${ex.byes}, lb ${ex.legByes}${ex.penalty ? `, p ${ex.penalty}` : ""})`);
    row("Total", `${inn.runs}/${inn.wickets}  (${formatOvers(inn.legalBalls, bpo)} ov, RR ${(inn.legalBalls ? (inn.runs * bpo) / inn.legalBalls : 0).toFixed(2)})`, true);
    const para = (label: string, text: string) => {
      ctx.font = `500 23px ${BODY}`;
      const lines = wrap(ctx, `${label} ${text}`, W - PAD * 2);
      R(() => {
        ctx.textAlign = "left";
        lines.forEach((l, i) => {
          ctx.fillStyle = GREY;
          ctx.font = `500 23px ${BODY}`;
          if (i === 0) {
            ctx.fillStyle = INK;
            ctx.font = `800 23px ${BODY}`;
            ctx.fillText(label, PAD, y + 34);
            const lw = ctx.measureText(label + " ").width;
            ctx.fillStyle = GREY;
            ctx.font = `500 23px ${BODY}`;
            ctx.fillText(l.slice(label.length + 1), PAD + lw, y + 34);
          } else ctx.fillText(l, PAD, y + 34 + i * 32);
        });
      });
      y += 18 + lines.length * 32;
    };
    const dnb = t.players.filter((p) => !inn.batters[p.id]);
    if (dnb.length) para(inn.isComplete ? "Did not bat:" : "Yet to bat:", dnb.map((p) => p.name).join(", "));
    if (inn.fallOfWickets.length) para("Fall of wickets:", inn.fallOfWickets.map((f) => `${f.runs}-${f.wicket} (${inn.batters[f.playerId]?.name ?? "?"}, ${f.overs})`).join(", "));
    y += 10;
    head(["O", "M", "R", "W", "Econ"], bcols, "Bowler");
    for (const bw of Object.values(inn.bowlers)) {
      R(() => {
        ctx.textAlign = "left";
        ctx.fillStyle = INK;
        fit(ctx, bw.name, bcols[0] - PAD - 60, 28, BODY, 700);
        ctx.fillText(bw.name, PAD, y + 42);
        ctx.textAlign = "right";
        ctx.font = `500 26px ${BODY}`;
        ctx.fillStyle = GREY;
        ctx.fillText(formatOvers(bw.legalBalls, bpo), bcols[0], y + 42);
        ctx.fillText(String(bw.maidens), bcols[1], y + 42);
        ctx.fillText(String(bw.runs), bcols[2], y + 42);
        ctx.fillStyle = INK;
        ctx.font = `800 28px ${BODY}`;
        ctx.fillText(String(bw.wickets), bcols[3], y + 42);
        ctx.fillStyle = GREY;
        ctx.font = `500 26px ${BODY}`;
        ctx.fillText(economy(bw.runs, bw.legalBalls, bpo).toFixed(2), bcols[4], y + 42);
        ctx.fillStyle = LINE;
        ctx.fillRect(PAD, y + 64, W - PAD * 2, 2);
      });
      y += 66;
    }
  }

  // footer
  y += 20;
  R(() => {
    ctx.fillStyle = NAVY;
    ctx.fillRect(0, y, W, 80);
    ctx.fillStyle = "rgba(255,255,255,.85)";
    ctx.font = `800 24px ${COND}`;
    ctx.textAlign = "right";
    const t = "SCORED LIVE ON INNINGS";
    ctx.fillText(t, W - PAD, y + 50);
    if (x.glyph) {
      const h = 34, w = (h * x.glyph.width) / x.glyph.height;
      ctx.drawImage(x.glyph, W - PAD - ctx.measureText(t).width - w - 12, y + 23, w, h);
    }
    ctx.textAlign = "left";
    ctx.fillStyle = GOLD;
    ctx.font = `700 22px ${BODY}`;
    ctx.fillText(new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }), PAD, y + 50);
  });
  y += 80;
  return y;
}

export function renderScorecard(s: MatchState, x: ScorecardExtras): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = 100;
  const h = paint(c.getContext("2d")!, s, x, true);
  c.height = Math.ceil(h);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, W, c.height);
  paint(ctx, s, x, false);
  return c;
}
