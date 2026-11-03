/** Tournament and match poster templates (canvas). */
import { BODY, COND, GOLD, alpha, badge, cover, darken, fit, hero, lighten, luminance, metalText, sparkles, spaced, stadium, trophy, vignette, type Pic } from "@/lib/poster-bg";

export type PosterSize = "post" | "story" | "square";
export const SIZES: Record<PosterSize, [number, number]> = { post: [1080, 1350], story: [1080, 1920], square: [1080, 1080] };

export interface MatchSide {
  name: string;
  short: string;
  color: string;
  logo: Pic | null;
  captain: Pic | null;
}

export interface EventPoster {
  title: string;
  subtitle: string;
  presenter: string;
  date: string; // yyyy-mm-dd or ""
  time: string; // HH:MM or ""
  venue: string;
  info: string;
  contact: string;
  color: string;
  logo: Pic | null;
  glyph: Pic | null;
  hero: Pic | null;
  heroCut: boolean;
  teams?: [MatchSide, MatchSide];
  capCut: boolean;
}

export type TemplateId = "t-floodlit" | "t-bold" | "t-gold" | "m-faceoff" | "m-night" | "m-classic";

export const TEMPLATES: { id: TemplateId; kind: "tournament" | "match"; label: string }[] = [
  { id: "t-floodlit", kind: "tournament", label: "Floodlights" },
  { id: "t-bold", kind: "tournament", label: "Big title" },
  { id: "t-gold", kind: "tournament", label: "Gold trophy" },
  { id: "m-faceoff", kind: "match", label: "Face-off" },
  { id: "m-night", kind: "match", label: "Night match" },
  { id: "m-classic", kind: "match", label: "Match card" },
];

const MONTHS = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];
const DAYS = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
function dateParts(iso: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return { day: String(+m[3]), month: MONTHS[+m[2] - 1], weekday: DAYS[d.getUTCDay()], year: m[1] };
}
function time12(t: string) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t);
  if (!m) return "";
  const h = +m[1];
  return `${((h + 11) % 12) + 1}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
}
const up = (s: string) => s.trim().toUpperCase();

function wrapWords(ctx: CanvasRenderingContext2D, text: string, maxW: number, max: number) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width <= maxW || !cur) cur = t;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.length > max ? [...lines.slice(0, max - 1), lines.slice(max - 1).join(" ")] : lines;
}

/** Title split over up to 2 lines, each as big as fits. Returns the y after the last line. */
function bigTitle(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, maxW: number, max: number, draw: (line: string, y: number, size: number) => void) {
  ctx.font = `800 ${max}px ${COND}`;
  const lines = wrapWords(ctx, up(text), maxW, 2);
  for (const l of lines) {
    const s = fit(ctx, l, maxW, lines.length > 1 ? max * 0.82 : max);
    y += s * 0.86;
    draw(l, y, s);
    y += s * 0.06;
  }
  return y;
}

function footerBrand(ctx: CanvasRenderingContext2D, d: EventPoster, W: number, H: number, color = "rgba(255,255,255,.75)") {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = `800 20px ${COND}`;
  spaced(ctx, 3);
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  const t = "MADE WITH INNINGS";
  ctx.fillText(t, W - 34, H - 30);
  if (d.glyph) {
    const h = 26, w = (h * d.glyph.width) / d.glyph.height;
    ctx.drawImage(d.glyph, W - 34 - ctx.measureText(t).width - w - 10, H - 30 - h / 2, w, h);
  }
  ctx.restore();
}

function infoLines(d: EventPoster) {
  return [d.info, d.venue, d.contact].map((s) => s.trim()).filter(Boolean);
}

// ── Tournament: floodlights (blue night, lightning, hero in the middle) ────
function tFloodlit(ctx: CanvasRenderingContext2D, d: EventPoster, W: number, H: number) {
  stadium(ctx, W, H, { sky: "#1b4d6b", glow: "#7fd3ff", seed: 3, horizon: 0.5, lightning: true });
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  let y = H * 0.07;
  if (d.presenter) {
    ctx.fillStyle = "rgba(255,255,255,.8)";
    spaced(ctx, 5);
    fit(ctx, `${up(d.presenter)} PRESENTS`, W - 200, 30);
    ctx.fillText(`${up(d.presenter)} PRESENTS`, W / 2, y + 30);
    spaced(ctx, 0);
    y += 46;
  }
  y = bigTitle(ctx, d.title, W / 2, y, W - 120, 190, (l, yy, s) => metalText(ctx, l, W / 2, yy, s, { glow: "rgba(127,211,255,.8)" }));
  if (d.subtitle) {
    ctx.save();
    ctx.fillStyle = "#fff";
    ctx.shadowColor = "#7fd3ff";
    ctx.shadowBlur = 20;
    fit(ctx, d.subtitle, W - 240, 66, BODY, "italic 800");
    ctx.fillText(d.subtitle, W / 2, y + 66);
    ctx.restore();
    y += 80;
  }
  const footerH = 70 + infoLines(d).length * 46;
  const hy = y + 10, hh = H - footerH - hy - 20;
  if (d.hero) hero(ctx, d.hero, W * 0.18, hy, W * 0.64, hh, "rgba(127,211,255,.9)", d.heroCut);
  else trophy(ctx, W / 2, hy + hh * 0.08, hh * 0.85);
  // date + time
  const dp = dateParts(d.date);
  const midY = hy + hh * 0.5;
  if (dp) {
    ctx.save();
    ctx.fillStyle = "#fff";
    ctx.shadowColor = "rgba(0,0,0,.6)";
    ctx.shadowBlur = 20;
    ctx.textAlign = "center";
    ctx.font = `800 150px ${COND}`;
    ctx.fillText(dp.day, W - 135, midY);
    ctx.font = `800 44px ${COND}`;
    spaced(ctx, 2);
    ctx.fillText(dp.month, W - 135, midY + 50);
    ctx.font = `700 22px ${BODY}`;
    ctx.fillStyle = "rgba(255,255,255,.75)";
    ctx.fillText(dp.weekday, W - 135, midY + 84);
    ctx.restore();
  }
  const t = time12(d.time);
  if (t) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(140, midY - 20, 92, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0,0,0,.82)";
    ctx.shadowColor = "rgba(127,211,255,.7)";
    ctx.shadowBlur = 30;
    ctx.fill();
    ctx.restore();
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff";
    ctx.font = `800 24px ${COND}`;
    spaced(ctx, 2);
    ctx.fillText("STARTS", 140, midY - 48);
    spaced(ctx, 0);
    const [hm, ap] = t.split(" ");
    fit(ctx, hm, 150, 64);
    ctx.fillText(hm, 140, midY + 8);
    ctx.font = `800 28px ${COND}`;
    ctx.fillText(ap, 140, midY + 40);
  }
  // footer lines
  let fy = H - footerH + 30;
  const lines = infoLines(d);
  lines.forEach((l, i) => {
    ctx.fillStyle = i === 0 ? "#fff" : "rgba(255,255,255,.85)";
    spaced(ctx, i === 0 ? 3 : 1);
    fit(ctx, up(l), W - 140, i === 0 ? 38 : 30, i === 0 ? COND : BODY, i === 0 ? 800 : 700);
    ctx.textAlign = "center";
    ctx.fillText(up(l), W / 2, fy);
    fy += 46;
  });
  spaced(ctx, 0);
  footerBrand(ctx, d, W, H);
}

// ── Tournament: giant title behind the hero, date badge (warm night) ───────
function tBold(ctx: CanvasRenderingContext2D, d: EventPoster, W: number, H: number) {
  stadium(ctx, W, H, { sky: "#4a2a6b", glow: "#ff7a3d", seed: 11, horizon: 0.62 });
  // speed streaks
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 9; i++) {
    const g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, "rgba(255,120,60,0)");
    g.addColorStop(0.5, "rgba(255,160,90,.35)");
    g.addColorStop(1, "rgba(255,120,60,0)");
    ctx.strokeStyle = g;
    ctx.lineWidth = 2 + (i % 3);
    ctx.beginPath();
    const y0 = H * (0.25 + i * 0.05);
    ctx.moveTo(-50, y0 + 120);
    ctx.lineTo(W + 50, y0 - 120);
    ctx.stroke();
  }
  ctx.restore();
  // giant title
  ctx.textAlign = "center";
  const words = up(d.title).split(/\s+/);
  const half = Math.ceil(words.length / 2);
  const lines = words.length > 1 ? [words.slice(0, half).join(" "), words.slice(half).join(" ")] : words;
  let ty = H * 0.17;
  lines.forEach((l) => {
    const s = fit(ctx, l, W - 80, 300);
    ty += s * 0.82;
    metalText(ctx, l, W / 2, ty, s, { glow: "rgba(0,0,0,.5)" });
    ty += s * 0.02;
  });
  const footerH = 150 + Math.max(0, infoLines(d).length - 1) * 40;
  const hy = H * 0.2, hh = H - footerH - hy;
  if (d.hero) hero(ctx, d.hero, W * 0.1, hy, W * 0.8, hh, "rgba(255,140,80,.8)", d.heroCut);
  else trophy(ctx, W / 2, ty + 30, Math.min(hh * 0.75, H - footerH - ty - 60));
  // date badge
  const dp = dateParts(d.date);
  if (dp) {
    const bw = 170, bx = W - bw - 40, by = 40;
    ctx.fillStyle = "#fff";
    ctx.fillRect(bx, by, bw, 120);
    ctx.fillStyle = "#E0384F";
    ctx.fillRect(bx, by + 120, bw, 56);
    ctx.textAlign = "center";
    ctx.fillStyle = "#E0384F";
    ctx.font = `800 110px ${COND}`;
    ctx.fillText(dp.day, bx + bw / 2, by + 104);
    ctx.fillStyle = "#fff";
    fit(ctx, dp.month, bw - 20, 40);
    ctx.fillText(dp.month, bx + bw / 2, by + 162);
  }
  if (d.logo || d.presenter) {
    if (d.logo) badge(ctx, d.logo, "", d.color, 100, 100, 60);
    else {
      ctx.save();
      ctx.translate(58, H * 0.62);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = "rgba(255,255,255,.85)";
      ctx.textAlign = "center";
      spaced(ctx, 4);
      fit(ctx, up(d.presenter), H * 0.5, 28);
      ctx.fillText(up(d.presenter), 0, 0);
      ctx.restore();
    }
  }
  // bottom bar
  const lines2 = infoLines(d);
  ctx.textAlign = "center";
  let fy = H - footerH + 34;
  if (d.subtitle) {
    ctx.fillStyle = "#fff";
    spaced(ctx, 3);
    fit(ctx, up(d.subtitle), W - 120, 46);
    ctx.fillText(up(d.subtitle), W / 2, fy + 10);
    fy += 54;
  }
  lines2.forEach((l, i) => {
    const s = fit(ctx, up(l), W - 200, 28, BODY, 800);
    ctx.font = `800 ${s}px ${BODY}`;
    const w = ctx.measureText(up(l)).width + 40;
    if (i === 0) {
      ctx.fillStyle = "#E0384F";
      ctx.fillRect(W / 2 - w / 2, fy - s - 4, w, s + 18);
    }
    ctx.fillStyle = "#fff";
    ctx.fillText(up(l), W / 2, fy + 2);
    fy += 42;
  });
  spaced(ctx, 0);
  footerBrand(ctx, d, W, H);
}

// ── Tournament: team-colour premium with gold trophy and detail list ───────
function tGold(ctx: CanvasRenderingContext2D, d: EventPoster, W: number, H: number) {
  const base = luminance(d.color) > 0.4 ? darken(d.color, 0.6) : d.color;
  const g = ctx.createRadialGradient(W / 2, H * 0.35, 50, W / 2, H * 0.5, H * 0.9);
  g.addColorStop(0, lighten(base, 0.15));
  g.addColorStop(0.6, darken(base, 0.4));
  g.addColorStop(1, darken(base, 0.75));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // gold rays behind the trophy
  ctx.save();
  ctx.translate(W / 2, H * 0.4);
  for (let i = 0; i < 24; i++) {
    ctx.rotate((Math.PI * 2) / 24);
    ctx.fillStyle = i % 2 ? "rgba(242,201,76,.07)" : "rgba(242,201,76,.02)";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-60, -H);
    ctx.lineTo(60, -H);
    ctx.fill();
  }
  ctx.restore();
  // frame
  ctx.strokeStyle = alpha(GOLD, 0.8);
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, W - 72, H - 72);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(50, 50, W - 100, H - 100);
  ctx.textAlign = "center";
  let y = 120;
  if (d.logo) {
    badge(ctx, d.logo, "", d.color, W / 2, y + 30, 52);
    y += 110;
  }
  if (d.presenter) {
    ctx.fillStyle = alpha(GOLD, 0.9);
    spaced(ctx, 5);
    fit(ctx, `${up(d.presenter)} PRESENTS`, W - 220, 28);
    ctx.fillText(`${up(d.presenter)} PRESENTS`, W / 2, y + 10);
    spaced(ctx, 0);
    y += 30;
  }
  y = bigTitle(ctx, d.title, W / 2, y, W - 180, 170, (l, yy, s) => metalText(ctx, l, W / 2, yy, s, { tint: "#f7d67a", glow: "rgba(0,0,0,.5)" }));
  if (d.subtitle) {
    ctx.fillStyle = "#fff";
    fit(ctx, d.subtitle, W - 260, 52, BODY, "italic 800");
    ctx.fillText(d.subtitle, W / 2, y + 58);
    y += 70;
  }
  const rows: string[] = [];
  const dp = dateParts(d.date);
  if (dp) rows.push(`${dp.weekday} ${dp.day} ${dp.month}${d.time ? ` · ${time12(d.time)}` : ""}`);
  rows.push(...infoLines(d));
  const listH = rows.length * 64 + 60;
  const th = Math.min(H - y - listH - 110, H * 0.42);
  if (d.hero) hero(ctx, d.hero, W * 0.2, y + 20, W * 0.6, th, "rgba(242,201,76,.7)", d.heroCut);
  else trophy(ctx, W / 2, y + 30, th);
  let ly = H - listH - 60;
  rows.forEach((r) => {
    ctx.fillStyle = "rgba(0,0,0,.35)";
    ctx.beginPath();
    ctx.roundRect(110, ly, W - 220, 52, 26);
    ctx.fill();
    ctx.strokeStyle = alpha(GOLD, 0.6);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#fff";
    const s = fit(ctx, up(r), W - 280, 28, BODY, 800);
    ctx.font = `800 ${s}px ${BODY}`;
    ctx.textBaseline = "middle";
    ctx.fillText(up(r), W / 2, ly + 27);
    ctx.textBaseline = "alphabetic";
    ly += 64;
  });
  sparkles(ctx, W, H, GOLD, 5, 40);
  footerBrand(ctx, d, W, H - 40);
}

// ── Match helpers ───────────────────────────────────────────────────────────
function sides(d: EventPoster): [MatchSide, MatchSide] {
  return d.teams ?? [{ name: "Team A", short: "A", color: "#1D4ED8", logo: null, captain: null }, { name: "Team B", short: "B", color: "#DC2626", logo: null, captain: null }];
}
function vs(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.save();
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 2.2);
  g.addColorStop(0, "rgba(255,255,255,.9)");
  g.addColorStop(0.3, "rgba(242,201,76,.45)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(cx - r * 2.2, cy - r * 2.2, r * 4.4, r * 4.4);
  ctx.restore();
  metalText(ctx, "VS", cx, cy + r * 0.38, r * 1.1, { tint: "#f7d67a", glow: "rgba(0,0,0,.6)" });
}
function sideName(ctx: CanvasRenderingContext2D, s: MatchSide, cx: number, y: number, maxW: number) {
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.6)";
  ctx.shadowBlur = 12;
  const l = up(s.name);
  fit(ctx, l, maxW, 64);
  ctx.fillText(l, cx, y);
  ctx.restore();
}

// ── Match: split team colours (face-off) ────────────────────────────────────
function mFaceoff(ctx: CanvasRenderingContext2D, d: EventPoster, W: number, H: number) {
  const [a, b] = sides(d);
  stadium(ctx, W, H, { sky: "#2b3a55", glow: "#ffffff", seed: 21, horizon: 0.5, lights: 2 });
  ctx.save();
  ctx.globalCompositeOperation = "overlay";
  ctx.fillStyle = a.color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W * 0.58, 0);
  ctx.lineTo(W * 0.42, H);
  ctx.lineTo(0, H);
  ctx.fill();
  ctx.fillStyle = b.color;
  ctx.beginPath();
  ctx.moveTo(W * 0.58, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, H);
  ctx.lineTo(W * 0.42, H);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = a.color;
  ctx.fillRect(0, 0, W * 0.5, H);
  ctx.fillStyle = b.color;
  ctx.fillRect(W * 0.5, 0, W * 0.5, H);
  ctx.restore();
  // light seam
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const sg = ctx.createLinearGradient(W * 0.4, 0, W * 0.6, 0);
  sg.addColorStop(0, "rgba(255,255,255,0)");
  sg.addColorStop(0.5, "rgba(255,255,255,.5)");
  sg.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(W * 0.55, 0);
  ctx.lineTo(W * 0.61, 0);
  ctx.lineTo(W * 0.45, H);
  ctx.lineTo(W * 0.39, H);
  ctx.fill();
  ctx.restore();
  vignette(ctx, W, H, 0.5);
  // outlined headline
  ctx.textAlign = "center";
  const head = d.subtitle ? up(d.subtitle) : "MATCH DAY";
  const hs = fit(ctx, head, W - 100, 190);
  ctx.font = `800 ${hs}px ${COND}`;
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#fff";
  ctx.save();
  ctx.shadowColor = "rgba(255,255,255,.7)";
  ctx.shadowBlur = 20;
  ctx.strokeText(head, W / 2, 80 + hs * 0.85);
  ctx.restore();
  let y = 80 + hs * 0.85 + 50;
  if (d.title) {
    ctx.fillStyle = "rgba(255,255,255,.9)";
    spaced(ctx, 4);
    fit(ctx, up(d.title), W - 160, 34);
    ctx.fillText(up(d.title), W / 2, y);
    spaced(ctx, 0);
    y += 20;
  }
  const footerH = 120 + infoLines(d).length * 44;
  const top = y + 20, bot = H - footerH - 120;
  const useCap = d.capCut && a.captain && b.captain;
  if (useCap) {
    hero(ctx, a.captain!, -W * 0.02, top, W * 0.52, bot - top + 60, alpha(lighten(a.color, 0.3), 0.9), true);
    hero(ctx, b.captain!, W * 0.5, top, W * 0.52, bot - top + 60, alpha(lighten(b.color, 0.3), 0.9), true);
  } else {
    const r = Math.min(170, (bot - top) * 0.32);
    badge(ctx, a.logo, a.short, a.color, W * 0.25, (top + bot) / 2, r);
    badge(ctx, b.logo, b.short, b.color, W * 0.75, (top + bot) / 2, r);
  }
  vs(ctx, W / 2, (top + bot) / 2, 90);
  sideName(ctx, a, W * 0.25, bot + 90, W * 0.44);
  sideName(ctx, b, W * 0.75, bot + 90, W * 0.44);
  // date / info
  const dp = dateParts(d.date);
  let fy = H - footerH + 40;
  ctx.textAlign = "center";
  if (dp || d.time) {
    ctx.fillStyle = GOLD;
    spaced(ctx, 3);
    const t = [dp ? `${dp.weekday} ${dp.day} ${dp.month}` : "", time12(d.time)].filter(Boolean).join(" · ");
    fit(ctx, t, W - 140, 40);
    ctx.fillText(t, W / 2, fy);
    spaced(ctx, 0);
    fy += 48;
  }
  infoLines(d).forEach((l) => {
    ctx.fillStyle = "rgba(255,255,255,.9)";
    fit(ctx, up(l), W - 160, 28, BODY, 800);
    ctx.fillText(up(l), W / 2, fy);
    fy += 42;
  });
  footerBrand(ctx, d, W, H);
}

// ── Match: night stadium with gold VS and a big time ───────────────────────
function mNight(ctx: CanvasRenderingContext2D, d: EventPoster, W: number, H: number) {
  const [a, b] = sides(d);
  stadium(ctx, W, H, { sky: luminance(a.color) > 0.4 ? darken(a.color, 0.5) : a.color, glow: GOLD, seed: 31, horizon: 0.42, lights: 4 });
  ctx.textAlign = "center";
  let y = 110;
  if (d.title) {
    ctx.fillStyle = "#fff";
    spaced(ctx, 5);
    fit(ctx, up(d.title), W - 160, 36);
    ctx.fillText(up(d.title), W / 2, y);
    spaced(ctx, 0);
    y += 30;
  }
  const label = d.subtitle ? up(d.subtitle) : "MATCH DAY";
  const ls = fit(ctx, label, W - 200, 130);
  metalText(ctx, label, W / 2, y + ls * 0.9, ls, { tint: "#f7d67a", glow: "rgba(242,201,76,.6)" });
  y += ls + 60;
  const cy = y + 190;
  const useCap = d.capCut && a.captain && b.captain;
  if (useCap) {
    hero(ctx, a.captain!, 0, y - 40, W * 0.5, 460, alpha(lighten(a.color, 0.3), 0.9), true);
    hero(ctx, b.captain!, W * 0.5, y - 40, W * 0.5, 460, alpha(lighten(b.color, 0.3), 0.9), true);
  } else {
    badge(ctx, a.logo, a.short, a.color, W * 0.24, cy, 150);
    badge(ctx, b.logo, b.short, b.color, W * 0.76, cy, 150);
  }
  vs(ctx, W / 2, cy, 80);
  sideName(ctx, a, W * 0.24, cy + 230, W * 0.42);
  sideName(ctx, b, W * 0.76, cy + 230, W * 0.42);
  // time block
  let fy = cy + 320;
  const t = time12(d.time);
  const dp = dateParts(d.date);
  if (t || dp) {
    const bw = W - 260, bh = 150;
    ctx.fillStyle = "rgba(0,0,0,.6)";
    ctx.beginPath();
    ctx.roundRect(130, fy, bw, bh, 26);
    ctx.fill();
    ctx.strokeStyle = alpha(GOLD, 0.7);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#fff";
    if (t) {
      ctx.font = `800 84px ${COND}`;
      ctx.fillText(t, W / 2, fy + 86);
    }
    if (dp) {
      ctx.fillStyle = GOLD;
      ctx.font = `800 30px ${COND}`;
      spaced(ctx, 3);
      ctx.fillText(`${dp.weekday} ${dp.day} ${dp.month}`, W / 2, fy + (t ? 128 : 88));
      spaced(ctx, 0);
    }
    fy += bh + 50;
  }
  infoLines(d).forEach((l) => {
    if (fy > H - 70) return;
    ctx.fillStyle = "rgba(255,255,255,.92)";
    fit(ctx, up(l), W - 160, 30, BODY, 800);
    ctx.fillText(up(l), W / 2, fy);
    fy += 44;
  });
  footerBrand(ctx, d, W, H);
}

// ── Match: clean card in the first team's colour ───────────────────────────
function mClassic(ctx: CanvasRenderingContext2D, d: EventPoster, W: number, H: number) {
  const [a, b] = sides(d);
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, darken(a.color, 0.55));
  bg.addColorStop(0.5, "#0b0f1a");
  bg.addColorStop(1, darken(b.color, 0.55));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // big diagonal stripes in team colours
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = a.color;
  ctx.beginPath();
  ctx.moveTo(0, H * 0.28);
  ctx.lineTo(W, H * 0.12);
  ctx.lineTo(W, H * 0.2);
  ctx.lineTo(0, H * 0.36);
  ctx.fill();
  ctx.fillStyle = b.color;
  ctx.beginPath();
  ctx.moveTo(0, H * 0.82);
  ctx.lineTo(W, H * 0.66);
  ctx.lineTo(W, H * 0.74);
  ctx.lineTo(0, H * 0.9);
  ctx.fill();
  ctx.restore();
  sparkles(ctx, W, H, "#ffffff", 41, 50);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  const head = d.subtitle ? up(d.subtitle) : "MATCH DAY";
  const hs = fit(ctx, head, W - 140, 150);
  ctx.fillText(head, W / 2, 80 + hs * 0.85);
  if (d.title) {
    ctx.fillStyle = GOLD;
    spaced(ctx, 4);
    fit(ctx, up(d.title), W - 160, 32);
    ctx.fillText(up(d.title), W / 2, 80 + hs * 0.85 + 50);
    spaced(ctx, 0);
  }
  const cy = H * 0.5;
  badge(ctx, a.logo, a.short, a.color, W * 0.27, cy - 40, 160);
  badge(ctx, b.logo, b.short, b.color, W * 0.73, cy - 40, 160);
  ctx.fillStyle = "#fff";
  ctx.font = `800 110px ${COND}`;
  ctx.fillText("VS", W / 2, cy);
  sideName(ctx, a, W * 0.27, cy + 190, W * 0.44);
  sideName(ctx, b, W * 0.73, cy + 190, W * 0.44);
  const dp = dateParts(d.date);
  let fy = H * 0.9 + 10;
  const t = [dp ? `${dp.day} ${dp.month}` : "", time12(d.time)].filter(Boolean).join(" · ");
  if (t) {
    ctx.fillStyle = "#fff";
    spaced(ctx, 3);
    fit(ctx, t, W - 160, 40);
    ctx.fillText(t, W / 2, fy);
    spaced(ctx, 0);
    fy += 44;
  }
  const lines = infoLines(d);
  if (lines.length) {
    ctx.fillStyle = "rgba(255,255,255,.85)";
    fit(ctx, up(lines.join(" · ")), W - 160, 26, BODY, 800);
    ctx.fillText(up(lines.join(" · ")), W / 2, Math.min(fy, H - 60));
  }
  footerBrand(ctx, d, W, H);
}

export function drawEvent(canvas: HTMLCanvasElement, d: EventPoster, tpl: TemplateId, size: PosterSize) {
  const [W, H] = SIZES[size];
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.clearRect(0, 0, W, H);
  const f = { "t-floodlit": tFloodlit, "t-bold": tBold, "t-gold": tGold, "m-faceoff": mFaceoff, "m-night": mNight, "m-classic": mClassic }[tpl];
  f(ctx, d, W, H);
  void cover;
}
