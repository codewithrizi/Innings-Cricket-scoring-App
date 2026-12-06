/** Tournament format posters: knockout bracket + group cards (5 designs). */
import { BODY, COND, GOLD, alpha, darken, fit, lighten, luminance, metalText, rng, sparkles, spaced, stadium, trophy, vignette, type Pic } from "@/lib/poster-bg";

export interface FormatMatch {
  a: string;
  b: string;
  win?: "a" | "b" | null;
}
export interface FormatRound {
  name: string;
  matches: FormatMatch[];
}
export interface FormatData {
  title: string;
  heading: string;
  presenter: string;
  summary: string;
  color: string;
  logo: Pic | null;
  glyph: Pic | null;
  groups: { name: string; round?: number; teams: { name: string; pts: number | null; through: boolean }[] }[];
  roundNotes?: Record<number, string>;
  /** First knockout round first, final last */
  bracket: FormatRound[];
  champion: string | null;
}

export type FormatTpl = "schedule" | "blackgold" | "grid" | "navy" | "team";
export const FORMAT_TEMPLATES: { id: FormatTpl; label: string }[] = [
  { id: "schedule", label: "Schedule blue" },
  { id: "blackgold", label: "Black & gold" },
  { id: "grid", label: "Laurel grid" },
  { id: "navy", label: "Championship navy" },
  { id: "team", label: "Team stadium" },
];
export type FormatSize = "wide" | "post" | "square" | "story";
export const FORMAT_SIZES: Record<FormatSize, [number, number]> = { wide: [1920, 1080], post: [1080, 1350], square: [1080, 1080], story: [1080, 1920] };

interface Style {
  box: (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, text: string, side: 1 | -1, strong: boolean) => void;
  line: string;
  lineW: number;
  curve: boolean;
  label: string;
  title: "metal" | "gold";
  champion: "pill" | "plate";
  laurel: boolean;
  groupHead: string;
  groupBody: string;
  groupText: string;
}

const up = (s: string) => s.trim().toUpperCase();

function textIn(ctx: CanvasRenderingContext2D, t: string, cx: number, cy: number, maxW: number, size: number, color: string, family = COND) {
  if (!t) return;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  fit(ctx, t, maxW, size, family, 800);
  ctx.fillText(t, cx, cy + 1);
  ctx.textBaseline = "alphabetic";
}

// ── backgrounds ─────────────────────────────────────────────────────────────
function bgSchedule(ctx: CanvasRenderingContext2D, W: number, H: number) {
  ctx.fillStyle = "#16306b";
  ctx.fillRect(0, 0, W, H);
  const r = rng(4);
  const s = 140;
  for (let y = -s; y < H + s; y += s * 0.866)
    for (let x = -s; x < W + s; x += s) {
      const off = (Math.round(y / (s * 0.866)) % 2) * (s / 2);
      ctx.fillStyle = `rgba(255,255,255,${0.015 + r() * 0.045})`;
      ctx.beginPath();
      ctx.moveTo(x + off, y);
      ctx.lineTo(x + off + s / 2, y + s * 0.866);
      ctx.lineTo(x + off - s / 2, y + s * 0.866);
      ctx.fill();
    }
  vignette(ctx, W, H, 0.45);
}
function bgBlack(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const g = ctx.createRadialGradient(W / 2, H * 0.4, 50, W / 2, H / 2, Math.max(W, H) * 0.75);
  g.addColorStop(0, "#2a2a2c");
  g.addColorStop(1, "#050505");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // corner gold accents
  ctx.strokeStyle = alpha(GOLD, 0.8);
  ctx.lineWidth = 3;
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
    const x0 = sx > 0 ? 30 : W - 30, y0 = sy > 0 ? 30 : H - 30;
    ctx.beginPath();
    ctx.moveTo(x0 + sx * W * 0.12, y0);
    ctx.lineTo(x0 + sx * 20, y0);
    ctx.lineTo(x0, y0 + sy * 20);
    ctx.lineTo(x0, y0 + sy * H * 0.25);
    ctx.stroke();
  }
}
function bgGrid(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#2b2d31");
  g.addColorStop(1, "#141518");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(255,255,255,.03)";
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y < H; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
}
function bgNavy(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const g = ctx.createRadialGradient(W / 2, H * 0.45, 40, W / 2, H / 2, Math.max(W, H) * 0.7);
  g.addColorStop(0, "#1d3570");
  g.addColorStop(1, "#0a1534");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  sparkles(ctx, W, H, GOLD, 8, 24);
}

// ── box styles ─────────────────────────────────────────────────────────────
function boxSchedule(team: string) {
  return (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, t: string, side: 1 | -1, strong: boolean) => {
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.4)";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fillStyle = strong ? "#2a4fa8" : "#203f8a";
    ctx.fill();
    ctx.restore();
    // colour tab on the outer end
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.clip();
    ctx.fillStyle = team;
    const tw = h * 0.9;
    if (side === 1) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + tw, y);
      ctx.lineTo(x + tw - h * 0.3, y + h);
      ctx.lineTo(x, y + h);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(x + w, y);
      ctx.lineTo(x + w - tw + h * 0.3, y);
      ctx.lineTo(x + w - tw, y + h);
      ctx.lineTo(x + w, y + h);
      ctx.fill();
    }
    ctx.restore();
    textIn(ctx, t, x + w / 2 + side * h * 0.25, y + h / 2, w - h * 1.3, h * 0.46, "#fff", BODY);
  };
}
function boxSilver(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, t: string, _s: 1 | -1, strong: boolean) {
  ctx.fillStyle = "#3a3a3c";
  ctx.beginPath();
  ctx.roundRect(x, y + h * 0.18, w, h, 4);
  ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, strong ? "#fff4c2" : "#f2f2f2");
  g.addColorStop(0.5, strong ? "#f2c94c" : "#c9cbce");
  g.addColorStop(1, strong ? "#b8891d" : "#8e9196");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  textIn(ctx, t, x + w / 2, y + h / 2, w - 16, h * 0.5, "#16181b", BODY);
}
function boxGrey(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, t: string, _s: 1 | -1, strong: boolean) {
  ctx.fillStyle = strong ? "#d6d8dc" : "#8b8e94";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  textIn(ctx, t, x + w / 2, y + h / 2, w - 14, h * 0.5, strong ? "#16181b" : "#ffffff", BODY);
}
function boxWhite(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, t: string, _s: 1 | -1, strong: boolean) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.35)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(1, strong ? "#f7e3a1" : "#c9d0dc");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h * 0.3);
  ctx.fill();
  ctx.restore();
  textIn(ctx, t, x + w / 2, y + h / 2, w - 16, h * 0.48, "#0a1534", BODY);
}
function boxGlass(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, t: string, _s: 1 | -1, strong: boolean) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fillStyle = strong ? "rgba(242,201,76,.28)" : "rgba(255,255,255,.12)";
  ctx.fill();
  ctx.strokeStyle = alpha(GOLD, strong ? 1 : 0.55);
  ctx.lineWidth = 2;
  ctx.stroke();
  textIn(ctx, t, x + w / 2, y + h / 2, w - 16, h * 0.48, "#fff", BODY);
}

function styleFor(tpl: FormatTpl, team: string): Style {
  const base = { groupText: "#fff" };
  if (tpl === "schedule") return { ...base, box: boxSchedule(luminance(team) > 0.7 ? "#16A34A" : team), line: "rgba(255,255,255,.85)", lineW: 2.5, curve: false, label: "rgba(255,255,255,.8)", title: "metal", champion: "pill", laurel: true, groupHead: "#F5B700", groupBody: "#203f8a" };
  if (tpl === "blackgold") return { ...base, box: boxSilver, line: alpha(GOLD, 0.9), lineW: 3, curve: false, label: alpha(GOLD, 0.9), title: "metal", champion: "plate", laurel: false, groupHead: "#c9cbce", groupBody: "#1d1d1f" };
  if (tpl === "grid") return { ...base, box: boxGrey, line: "rgba(255,255,255,.85)", lineW: 2.5, curve: true, label: "#ffffff", title: "gold", champion: "plate", laurel: true, groupHead: "#8b8e94", groupBody: "#25272b" };
  if (tpl === "navy") return { ...base, box: boxWhite, line: alpha(GOLD, 0.9), lineW: 3, curve: false, label: "#ffffff", title: "gold", champion: "plate", laurel: false, groupHead: GOLD, groupBody: "#13254f" };
  return { ...base, box: boxGlass, line: alpha(GOLD, 0.85), lineW: 2.5, curve: true, label: alpha(GOLD, 0.95), title: "metal", champion: "pill", laurel: true, groupHead: GOLD, groupBody: "rgba(0,0,0,.45)" };
}

function laurel(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  const g = ctx.createLinearGradient(cx - r, 0, cx + r, 0);
  g.addColorStop(0, "#8a6212");
  g.addColorStop(0.5, "#ffe08a");
  g.addColorStop(1, "#8a6212");
  ctx.fillStyle = g;
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI / 2 + dir * (0.35 + i * 0.27);
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a + (dir > 0 ? Math.PI / 2 + 0.5 : -Math.PI / 2 - 0.5));
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.07, r * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

/** Connector from two boxes (y1, y2) at x into one at (x2, ym) */
function joint(ctx: CanvasRenderingContext2D, st: Style, x: number, y1: number, y2: number, x2: number, ym: number) {
  ctx.strokeStyle = st.line;
  ctx.lineWidth = st.lineW;
  const mx = (x + x2) / 2;
  ctx.beginPath();
  if (st.curve) {
    const r = Math.min(14, Math.abs(mx - x));
    const dir = Math.sign(x2 - x);
    for (const y of [y1, y2]) {
      ctx.moveTo(x, y);
      ctx.lineTo(mx - dir * r, y);
      ctx.quadraticCurveTo(mx, y, mx, y + Math.sign(ym - y) * r);
      ctx.lineTo(mx, ym);
    }
  } else {
    ctx.moveTo(x, y1);
    ctx.lineTo(mx, y1);
    ctx.lineTo(mx, y2);
    ctx.lineTo(x, y2);
    ctx.moveTo(mx, ym);
  }
  ctx.moveTo(mx, ym);
  ctx.lineTo(x2, ym);
  ctx.stroke();
}

function drawBracket(ctx: CanvasRenderingContext2D, d: FormatData, st: Style, x0: number, y0: number, w: number, h: number) {
  const rounds = d.bracket;
  if (!rounds.length) return;
  const first = rounds[0].matches.length * 2; // teams in round 1
  const cx = x0 + w / 2;
  // centre piece
  const centreW = Math.min(w * 0.26, 420);
  const trophyH = Math.min(h * 0.33, 250);
  const cupTop = y0 + h * 0.04;
  if (st.laurel) laurel(ctx, cx, cupTop + trophyH * 0.42, trophyH * 0.55);
  trophy(ctx, cx, cupTop, trophyH);
  if (first <= 2) {
    // only a final
    const bw = Math.min(360, w * 0.32), bh = Math.min(70, h * 0.13);
    const by = cupTop + trophyH + 40;
    st.box(ctx, cx - bw - 30, by, bw, bh, rounds[0].matches[0]?.a ?? "", 1, true);
    st.box(ctx, cx + 30, by, bw, bh, rounds[0].matches[0]?.b ?? "", -1, true);
    metalText(ctx, "VS", cx, by + bh * 0.75, bh * 0.9, { tint: "#f7d67a" });
    championTag(ctx, d, st, cx, by + bh + 40, Math.min(360, w * 0.3));
    return;
  }
  const cols = Math.log2(first) - 1; // columns per side before the final
  const colW = (w - centreW) / 2 / cols;
  const bw = Math.min(colW * 0.8, 300);
  const perSide = first / 2;
  const bh = Math.min(64, (h / perSide) * 0.62);
  const labelH = 34;
  const top = y0 + labelH, bot = y0 + h;
  const slotY = (n: number, i: number) => top + ((bot - top) / n) * (i + 0.5);
  const sides: [1 | -1, number][] = [[1, x0], [-1, x0 + w]];
  for (const [side, edge] of sides) {
    for (let c = 0; c < cols; c++) {
      const n = perSide / 2 ** c;
      const x = side === 1 ? edge + c * colW : edge - c * colW - bw;
      // round label
      ctx.fillStyle = st.label;
      ctx.textAlign = "center";
      spaced(ctx, 2);
      fit(ctx, up(rounds[c]?.name ?? ""), bw, 22, COND, 800);
      ctx.fillText(up(rounds[c]?.name ?? ""), x + bw / 2, y0 + 20);
      spaced(ctx, 0);
      for (let i = 0; i < n; i++) {
        const yc = slotY(n, i);
        // team names: round c match index
        const mi = side === 1 ? Math.floor(i / 2) : Math.floor(n / 2) + Math.floor(i / 2);
        const m = rounds[c]?.matches[mi];
        const t = m ? (i % 2 === 0 ? m.a : m.b) : "";
        const won = !!m?.win && m.win === (i % 2 === 0 ? "a" : "b");
        const lost = !!m?.win && !won;
        ctx.save();
        if (lost) ctx.globalAlpha = 0.45;
        st.box(ctx, x, yc - bh / 2, bw, bh, t, side, won);
        ctx.restore();
        if (i % 2 === 1) {
          const y1 = slotY(n, i - 1), y2 = yc;
          const nx = side === 1 ? x + bw : x;
          const tx = side === 1 ? edge + (c + 1) * colW : edge - (c + 1) * colW;
          if (c + 1 < cols) joint(ctx, st, nx, y1, y2, tx, (y1 + y2) / 2);
          else joint(ctx, st, nx, y1, y2, side === 1 ? cx - centreW / 2 + 10 : cx + centreW / 2 - 10, (y1 + y2) / 2);
        }
      }
    }
  }
  // final boxes in the middle
  const fin = rounds[rounds.length - 1]?.matches[0];
  const fw = Math.min(centreW * 0.46, 200), fh = bh;
  const fy = slotY(1, 0) - fh / 2;
  ctx.save();
  if (fin?.win === "b") ctx.globalAlpha = 0.45;
  st.box(ctx, cx - fw - 8, fy, fw, fh, fin?.a ?? "", 1, true);
  ctx.restore();
  ctx.save();
  if (fin?.win === "a") ctx.globalAlpha = 0.45;
  st.box(ctx, cx + 8, fy, fw, fh, fin?.b ?? "", -1, true);
  ctx.restore();
  ctx.fillStyle = st.label;
  ctx.textAlign = "center";
  ctx.font = `800 30px ${COND}`;
  spaced(ctx, 4);
  ctx.fillText("FINAL", cx, fy - 16);
  spaced(ctx, 0);
  championTag(ctx, d, st, cx, fy + fh + 34, Math.min(centreW * 0.85, 340));
}

function championTag(ctx: CanvasRenderingContext2D, d: FormatData, st: Style, cx: number, y: number, w: number) {
  const h = 62;
  if (st.champion === "pill") {
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.4)";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, y, w, h, h / 2);
    ctx.fillStyle = "#F5B700";
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = "#7a5310";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(cx - w / 2 + 6, y + 6, w - 12, h - 12, (h - 12) / 2);
    ctx.stroke();
    textIn(ctx, d.champion ? up(d.champion) : "CHAMPION", cx, y + h / 2, w - 40, 34, "#16306b", COND);
  } else {
    ctx.fillStyle = st.label;
    ctx.textAlign = "center";
    ctx.font = `800 22px ${COND}`;
    spaced(ctx, 3);
    ctx.fillText("CHAMPION", cx, y + 4);
    spaced(ctx, 0);
    const g = ctx.createLinearGradient(0, y + 14, 0, y + 14 + h);
    g.addColorStop(0, "#ffe08a");
    g.addColorStop(1, "#b8891d");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2 + 20, y + 14);
    ctx.lineTo(cx + w / 2 - 20, y + 14);
    ctx.lineTo(cx + w / 2, y + 14 + h);
    ctx.lineTo(cx - w / 2, y + 14 + h);
    ctx.closePath();
    ctx.fill();
    textIn(ctx, d.champion ? up(d.champion) : "", cx, y + 14 + h / 2, w - 50, 32, "#1a1405", COND);
  }
}

function drawGroups(ctx: CanvasRenderingContext2D, d: FormatData, st: Style, x0: number, y0: number, w: number, h: number) {
  if (!d.groups.length) return;
  const rounds = [...new Set(d.groups.map((g) => g.round ?? 1))].sort((a, b) => a - b);
  const multi = rounds.length > 1;
  const perRowMax = w > 1500 ? 8 : 4;
  const noteH = multi ? 34 : 0;
  // rows needed by every round
  const layout = rounds.map((r) => {
    const list = d.groups.filter((g) => (g.round ?? 1) === r);
    const perRow = Math.min(list.length, perRowMax);
    return { r, list, perRow, rows: Math.ceil(list.length / perRow) };
  });
  const totalRows = layout.reduce((a, l) => a + l.rows, 0);
  const gap = 22;
  // each round's cards are as tall as its biggest pool needs, scaled down together if short of room
  const want = layout.map((l) => 46 + 30 + Math.min(10, Math.max(...l.list.map((g) => g.teams.length), 1)) * 34);
  const room = h - layout.length * noteH - (totalRows - layout.length) * gap - (layout.length - 1) * (gap + 10);
  const need = layout.reduce((a, l, i) => a + l.rows * want[i], 0);
  const k = Math.min(1, room / need);
  const used = need * k + layout.length * noteH + (totalRows - layout.length) * gap + (layout.length - 1) * (gap + 10);
  let y = y0 + Math.max(0, (h - used) / 2);
  for (const [li, l] of layout.entries()) {
    const ch = want[li] * k;
    const teamsHere = Math.min(10, Math.max(...l.list.map((g) => g.teams.length), 1));
    const headH = Math.min(46, Math.max(26, ch * 0.2));
    const lineH = Math.min(34, (ch - headH - 26) / teamsHere);
    if (multi) {
      ctx.fillStyle = st.label;
      ctx.textAlign = "center";
      spaced(ctx, 3);
      const note = up(d.roundNotes?.[l.r] ?? `Round ${l.r}`);
      fit(ctx, note, w * 0.8, 22, COND, 800);
      ctx.fillText(note, x0 + w / 2, y + 22);
      spaced(ctx, 0);
      y += noteH;
    }
    const cw = Math.min(300, (w - (l.perRow - 1) * gap) / l.perRow);
    l.list.forEach((g, i) => {
      const r = Math.floor(i / l.perRow), c = i % l.perRow;
      const inRow = r === l.rows - 1 ? l.list.length - r * l.perRow : l.perRow;
      const x = x0 + (w - (inRow * cw + (inRow - 1) * gap)) / 2 + c * (cw + gap);
      const gy = y + r * (ch + gap);
      groupCard(ctx, st, g, x, gy, cw, headH, lineH, multi);
    });
    y += l.rows * ch + (l.rows - 1) * gap + 10 + gap;
  }
}

function groupCard(ctx: CanvasRenderingContext2D, st: Style, g: FormatData["groups"][number], x: number, y: number, cw: number, headH: number, lineH: number, multi: boolean) {
  const shown = g.teams.slice(0, 10);
  const bodyH = shown.length * lineH + 24 + (g.teams.length > 10 ? lineH : 0);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.4)";
  ctx.shadowBlur = 14;
  ctx.fillStyle = st.groupBody;
  ctx.beginPath();
  ctx.roundRect(x, y + headH * 0.5, cw, headH * 0.5 + bodyH, 10);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "rgba(255,255,255,.12)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x + 8, y + headH + 6, cw - 16, bodyH - 14, 8);
  ctx.stroke();
  ctx.fillStyle = st.groupHead;
  ctx.beginPath();
  ctx.roundRect(x, y, cw, headH, [8, 8, 0, 0]);
  ctx.fill();
  const title = multi ? g.name.replace(/^Round \d+ · /, "") : g.name;
  textIn(ctx, title, x + cw / 2, y + headH / 2, cw - 20, headH * 0.55, luminance(st.groupHead.startsWith("#") ? st.groupHead : "#F5B700") > 0.5 ? "#16181b" : "#fff", BODY);
  const anyPts = shown.some((t) => t.pts !== null);
  shown.forEach((t, k) => {
    const ly = y + headH + 16 + lineH * (k + 0.5);
    if (!anyPts) return textIn(ctx, t.name, x + cw / 2, ly, cw - 30, lineH * 0.56, st.groupText, BODY);
    if (t.through) {
      ctx.fillStyle = alpha(GOLD, 0.22);
      ctx.fillRect(x + 10, ly - lineH / 2 + 2, cw - 20, lineH - 4);
    }
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = t.through ? GOLD : st.groupText;
    fit(ctx, t.name, cw - 100, lineH * 0.54, BODY, 800);
    ctx.fillText(t.name, x + 22, ly + 1);
    ctx.textAlign = "right";
    ctx.font = `800 ${lineH * 0.54}px ${COND}`;
    ctx.fillText(`${t.pts ?? 0} PTS`, x + cw - 22, ly + 1);
    ctx.textBaseline = "alphabetic";
  });
  if (g.teams.length > 10) textIn(ctx, `+${g.teams.length - 10} more`, x + cw / 2, y + headH + 16 + lineH * 10.5, cw - 30, lineH * 0.5, "rgba(255,255,255,.6)", BODY);
}

export function drawFormat(canvas: HTMLCanvasElement, d: FormatData, tpl: FormatTpl, size: FormatSize) {
  const [W, H] = FORMAT_SIZES[size];
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high"; // photos are scaled to fit; the default "low" makes faces blocky
  ctx.imageSmoothingQuality = "high";
  if (tpl === "schedule") bgSchedule(ctx, W, H);
  else if (tpl === "blackgold") bgBlack(ctx, W, H);
  else if (tpl === "grid") bgGrid(ctx, W, H);
  else if (tpl === "navy") bgNavy(ctx, W, H);
  else {
    stadium(ctx, W, H, { sky: luminance(d.color) > 0.4 ? darken(d.color, 0.55) : darken(d.color, 0.15), glow: GOLD, seed: 19, horizon: 0.3, lights: 2 });
    ctx.fillStyle = "rgba(0,0,0,.45)";
    ctx.fillRect(0, 0, W, H);
  }
  const st = styleFor(tpl, d.color);
  // header
  ctx.textAlign = "center";
  let y = H * 0.045;
  if (d.presenter) {
    ctx.fillStyle = "rgba(255,255,255,.75)";
    spaced(ctx, 5);
    fit(ctx, `${up(d.presenter)} PRESENTS`, W * 0.6, 24);
    ctx.fillText(`${up(d.presenter)} PRESENTS`, W / 2, y + 22);
    spaced(ctx, 0);
    y += 34;
  }
  if (tpl === "navy" || tpl === "blackgold") {
    ctx.strokeStyle = alpha(GOLD, 0.8);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2 - W * 0.3, y + 6);
    ctx.lineTo(W / 2 + W * 0.3, y + 6);
    ctx.stroke();
  }
  const ts = fit(ctx, up(d.title), W * 0.8, size === "wide" ? 78 : 70);
  metalText(ctx, up(d.title), W / 2, y + ts * 0.95, ts, { tint: st.title === "gold" ? "#f7d67a" : undefined, glow: "rgba(0,0,0,.5)" });
  y += ts * 1.05;
  ctx.fillStyle = GOLD;
  spaced(ctx, 6);
  fit(ctx, up(d.heading), W * 0.7, 34);
  ctx.fillText(up(d.heading), W / 2, y + 30);
  spaced(ctx, 0);
  y += 44;
  if (d.summary) {
    ctx.fillStyle = "rgba(255,255,255,.85)";
    fit(ctx, d.summary, W * 0.85, 24, BODY, 700);
    ctx.fillText(d.summary, W / 2, y + 22);
    y += 36;
  }
  const footer = 56;
  const area = H - y - footer - 10;
  const hasB = d.bracket.length > 0, hasG = d.groups.length > 0;
  const perRowMax = W > 1500 ? 8 : 4;
  const roundSet = [...new Set(d.groups.map((g) => g.round ?? 1))];
  const groupRows = roundSet.reduce((a, r) => {
    const n = d.groups.filter((g) => (g.round ?? 1) === r).length;
    return a + Math.ceil(n / Math.min(n, perRowMax));
  }, 0);
  const maxTeams = hasG ? Math.max(...d.groups.map((g) => Math.min(10, g.teams.length))) : 0;
  const groupNeed = hasG ? groupRows * (60 + maxTeams * 32 + 30) + (roundSet.length > 1 ? roundSet.length * 44 : 0) : 0;
  // the bracket only takes the room its rounds need; pools get the rest
  const perSide = hasB ? Math.max(1, d.bracket[0].matches.length) : 0;
  const bNeed = hasB ? Math.max(330, perSide * 95 + 200) : 0;
  const bH = hasB ? (hasG ? Math.max(Math.min(bNeed, area - Math.min(groupNeed, area * 0.72) - 30), Math.min(bNeed, area * 0.3)) : area) : 0;
  const gH = hasG ? (hasB ? area - bH - 30 : area) : 0;
  if (hasB) drawBracket(ctx, d, st, 50, y + 10, W - 100, bH - 10);
  if (hasG) drawGroups(ctx, d, st, 50, y + (hasB ? bH + 30 : 10), W - 100, gH - 10);
  // brand
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,.7)";
  ctx.font = `800 20px ${COND}`;
  spaced(ctx, 3);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const tw = ctx.measureText("MADE WITH INNINGS").width;
  if (d.glyph) {
    const gh = 26, gw = (gh * d.glyph.width) / d.glyph.height;
    ctx.drawImage(d.glyph, W / 2 - tw / 2 - gw - 10, H - footer / 2 - gh / 2, gw, gh);
  }
  ctx.fillText("MADE WITH INNINGS", W / 2, H - footer / 2);
  ctx.restore();
  void lighten;
}
