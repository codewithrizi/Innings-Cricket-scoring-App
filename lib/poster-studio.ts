/** Tournament and match poster templates (canvas). */
import { BODY, COND, GOLD, alpha, badge, cover, darken, fit, hero, lighten, luminance, metalText, sparkles, spaced, stadium, vignette, type Pic } from "@/lib/poster-bg";
import { art, ball, lightBg, paintBg, shapePath, type Art, type Bg, type Shape } from "@/lib/poster-themes";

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
  /** Artwork used when there is no photo */
  heroArt: Art;
  teams?: [MatchSide, MatchSide];
  capCut: boolean;
}

export type TemplateId = string;

export const TEMPLATES: { id: TemplateId; kind: "tournament" | "match"; label: string }[] = [
  { id: "t-floodlit", kind: "tournament", label: "Floodlights" },
  { id: "t-bold", kind: "tournament", label: "Big title" },
  { id: "t-gold", kind: "tournament", label: "Gold trophy" },
  { id: "m-faceoff", kind: "match", label: "Face-off" },
  { id: "m-night", kind: "match", label: "Night match" },
  { id: "m-classic", kind: "match", label: "Match card" },
  { id: "t-neon", kind: "tournament", label: "Neon night" },
  { id: "t-sunset", kind: "tournament", label: "Sunset stadium" },
  { id: "t-carbon", kind: "tournament", label: "Carbon gold" },
  { id: "t-pop", kind: "tournament", label: "Pop burst" },
  { id: "t-white", kind: "tournament", label: "Clean white" },
  { id: "t-stars", kind: "tournament", label: "Starry night" },
  { id: "t-register", kind: "tournament", label: "Registration open" },
  { id: "t-countdown", kind: "tournament", label: "Big date" },
  { id: "m-neon", kind: "match", label: "Neon VS" },
  { id: "m-sunset", kind: "match", label: "Sunset clash" },
  { id: "m-carbon", kind: "match", label: "Carbon shields" },
  { id: "m-pop", kind: "match", label: "Pop burst" },
  { id: "m-white", kind: "match", label: "Clean white" },
  { id: "m-stars", kind: "match", label: "Starry hex" },
  { id: "m-ticket", kind: "match", label: "Match ticket" },
  { id: "m-today", kind: "match", label: "Today" },
  { id: "m-final", kind: "match", label: "Big final" },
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
  else art(ctx, d.heroArt, W / 2, hy + hh * 0.08, hh * 0.85);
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
  else art(ctx, d.heroArt, W / 2, ty + 30, Math.min(hh * 0.75, H - footerH - ty - 60));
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
  else art(ctx, d.heroArt, W / 2, y + 30, th);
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
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high"; // photos are scaled to fit; the default "low" makes faces blocky
  ctx.imageSmoothingQuality = "high";
  ctx.clearRect(0, 0, W, H);
  const fixed: Record<string, (c: CanvasRenderingContext2D, d: EventPoster, W: number, H: number) => void> = { "t-floodlit": tFloodlit, "t-bold": tBold, "t-gold": tGold, "m-faceoff": mFaceoff, "m-night": mNight, "m-classic": mClassic, "t-register": tRegister, "t-countdown": tCountdown, "m-ticket": mTicket, "m-today": mToday, "m-final": mFinal };
  if (fixed[tpl]) fixed[tpl](ctx, d, W, H);
  else if (T_THEMES[tpl]) tTheme(ctx, d, W, H, T_THEMES[tpl]);
  else if (M_THEMES[tpl]) mTheme(ctx, d, W, H, M_THEMES[tpl]);
  else tFloodlit(ctx, d, W, H);
  void cover;
}

// ── Themed families ─────────────────────────────────────────────────────────
type TitleStyle = "metal" | "gold" | "neon" | "dark";
interface TTheme {
  bg: Bg;
  title: TitleStyle;
  glow: string;
  seed: number;
}
const T_THEMES: Record<string, TTheme> = {
  "t-neon": { bg: "neon", title: "neon", glow: "#ff2bd6", seed: 4 },
  "t-sunset": { bg: "stadium-warm", title: "metal", glow: "rgba(255,170,80,.8)", seed: 8 },
  "t-carbon": { bg: "carbon", title: "gold", glow: "rgba(0,0,0,.6)", seed: 2 },
  "t-pop": { bg: "pop", title: "metal", glow: "rgba(0,0,0,.45)", seed: 6 },
  "t-white": { bg: "white", title: "dark", glow: "rgba(0,0,0,0)", seed: 1 },
  "t-stars": { bg: "stars", title: "gold", glow: "rgba(242,201,76,.5)", seed: 9 },
};

function styledText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, style: TitleStyle, glow: string, accent: string) {
  if (style === "metal") return metalText(ctx, text, x, y, size, { glow });
  if (style === "gold") return metalText(ctx, text, x, y, size, { tint: "#f7d67a", glow });
  ctx.save();
  ctx.font = `800 ${size}px ${COND}`;
  ctx.textAlign = "center";
  if (style === "neon") {
    ctx.shadowColor = glow;
    ctx.shadowBlur = size * 0.3;
    ctx.lineWidth = size * 0.035;
    ctx.strokeStyle = glow;
    ctx.strokeText(text, x, y);
    ctx.shadowColor = "#00e5ff";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(text, x, y);
  } else {
    ctx.fillStyle = accent;
    ctx.fillText(text, x, y);
  }
  ctx.restore();
}

function chip(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, fill: string, color: string, size = 30) {
  ctx.font = `800 ${size}px ${COND}`;
  spaced(ctx, 2);
  const w = ctx.measureText(text).width + 44;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, y, w, size + 24, (size + 24) / 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, cx, y + (size + 24) / 2 + 1);
  ctx.textBaseline = "alphabetic";
  spaced(ctx, 0);
  return w;
}

function tTheme(ctx: CanvasRenderingContext2D, d: EventPoster, W: number, H: number, th: TTheme, measure = false): number {
  const light = lightBg(th.bg);
  if (!measure) {
    let band: number | undefined;
    if (light) {
      const m = document.createElement("canvas");
      m.width = W;
      m.height = H;
      band = tTheme(m.getContext("2d")!, d, W, H, th, true) + 20;
    }
    paintBg(ctx, W, H, th.bg, d.color, d.color, th.seed, band);
  }
  const ink = light ? "#0f172a" : "#ffffff";
  const accent = luminance(d.color) > 0.6 ? darken(d.color, 0.5) : d.color;
  const titleInk = light ? accent : "#fff";
  ctx.textAlign = "center";
  let y = H * 0.06;
  if (d.logo) {
    badge(ctx, d.logo, "", d.color, W / 2, y + 48, 50);
    y += 110;
  }
  if (d.presenter) {
    ctx.fillStyle = light ? "#ffffff" : "rgba(255,255,255,.85)";
    spaced(ctx, 5);
    fit(ctx, `${up(d.presenter)} PRESENTS`, W - 200, 30);
    ctx.fillText(`${up(d.presenter)} PRESENTS`, W / 2, y + 30);
    spaced(ctx, 0);
    y += 46;
  }
  y = bigTitle(ctx, d.title, W / 2, y, W - 120, 180, (l, yy, sz) => styledText(ctx, l, W / 2, yy, sz, th.title, th.glow, light ? "#ffffff" : titleInk));
  if (d.subtitle) {
    ctx.save();
    ctx.fillStyle = light ? "#ffffff" : GOLD;
    fit(ctx, d.subtitle, W - 240, 60, BODY, "italic 800");
    ctx.fillText(d.subtitle, W / 2, y + 62);
    ctx.restore();
    y += 76;
  }
  if (measure) return y;
  const lines = infoLines(d);
  const dp = dateParts(d.date);
  const t = time12(d.time);
  const footerH = 60 + lines.length * 44 + (dp || t ? 90 : 0);
  const hy = y + 10, hh = H - footerH - hy - 20;
  if (d.hero) hero(ctx, d.hero, W * 0.15, hy, W * 0.7, hh, light ? "rgba(0,0,0,.25)" : alpha(GOLD, 0.6), d.heroCut);
  else art(ctx, d.heroArt, W / 2, hy + hh * 0.06, hh * 0.88);
  let fy = H - footerH + 10;
  if (dp || t) {
    const parts = [dp ? `${dp.day} ${dp.month}` : null, dp ? dp.weekday : null, t || null].filter(Boolean) as string[];
    ctx.font = `800 30px ${COND}`;
    spaced(ctx, 2);
    const ws = parts.map((p) => ctx.measureText(p).width + 44);
    spaced(ctx, 0);
    let x = W / 2 - (ws.reduce((a, b) => a + b, 0) + (parts.length - 1) * 14) / 2;
    parts.forEach((p, i) => {
      chip(ctx, p, x + ws[i] / 2, fy, i === 0 ? GOLD : light ? accent : "rgba(255,255,255,.14)", i === 0 ? "#1a1405" : "#fff");
      x += ws[i] + 14;
    });
    fy += 100;
  }
  lines.forEach((l, i) => {
    ctx.fillStyle = light ? (i ? "#334155" : "#0f172a") : i ? "rgba(255,255,255,.85)" : "#fff";
    fit(ctx, up(l), W - 140, i ? 28 : 34, i ? BODY : COND, 800);
    ctx.textAlign = "center";
    ctx.fillText(up(l), W / 2, fy);
    fy += 44;
  });
  footerBrand(ctx, d, W, H - (light ? 20 : 0), light ? "rgba(15,23,42,.6)" : undefined);
  void ink;
  return y;
}

function tRegister(ctx: CanvasRenderingContext2D, d: EventPoster, W: number, H: number) {
  paintBg(ctx, W, H, "carbon", d.color);
  ctx.textAlign = "center";
  let y = 90;
  if (d.presenter) {
    ctx.fillStyle = alpha(GOLD, 0.95);
    spaced(ctx, 5);
    fit(ctx, `${up(d.presenter)} PRESENTS`, W - 200, 28);
    ctx.fillText(`${up(d.presenter)} PRESENTS`, W / 2, y);
    spaced(ctx, 0);
    y += 20;
  }
  y = bigTitle(ctx, d.title, W / 2, y, W - 140, 150, (l, yy, sz) => metalText(ctx, l, W / 2, yy, sz, { glow: "rgba(0,0,0,.6)" }));
  // ribbon
  const rh = 110;
  ctx.save();
  ctx.translate(W / 2, y + 90);
  ctx.rotate(-0.04);
  ctx.fillStyle = "#E0384F";
  ctx.fillRect(-W * 0.55, -rh / 2, W * 1.1, rh);
  ctx.fillStyle = "#fff";
  ctx.font = `800 82px ${COND}`;
  spaced(ctx, 6);
  ctx.textBaseline = "middle";
  ctx.fillText("REGISTRATION OPEN", 0, 4);
  ctx.restore();
  spaced(ctx, 0);
  y += 170;
  const parts = d.info.split(/·|\|/).map((s) => s.trim()).filter(Boolean).slice(0, 4);
  const artH = Math.max(160, H - y - 140 - Math.ceil(parts.length / 2) * 150 - 200);
  if (d.hero) hero(ctx, d.hero, W * 0.2, y, W * 0.6, artH, alpha(GOLD, 0.6), d.heroCut);
  else art(ctx, d.heroArt, W / 2, y + 10, artH - 20);
  y += artH + 20;
  // info cards
  const cw = (W - 200) / 2;
  parts.forEach((p, i) => {
    const x = 80 + (i % 2) * (cw + 40), yy = y + Math.floor(i / 2) * 140;
    ctx.fillStyle = "rgba(255,255,255,.07)";
    ctx.beginPath();
    ctx.roundRect(x, yy, cw, 120, 20);
    ctx.fill();
    ctx.strokeStyle = alpha(GOLD, 0.7);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = GOLD;
    fit(ctx, up(p), cw - 30, 48);
    ctx.textBaseline = "middle";
    ctx.fillText(up(p), x + cw / 2, yy + 62);
    ctx.textBaseline = "alphabetic";
  });
  y += Math.ceil(parts.length / 2) * 140 + 30;
  const dp = dateParts(d.date);
  const bottom = [dp ? `STARTS ${dp.day} ${dp.month}` : "", d.venue ? up(d.venue) : ""].filter(Boolean).join(" · ");
  if (bottom) {
    ctx.fillStyle = "#fff";
    fit(ctx, bottom, W - 140, 32, BODY, 800);
    ctx.fillText(bottom, W / 2, y + 20);
    y += 60;
  }
  if (d.contact) {
    chip(ctx, up(d.contact), W / 2, Math.min(y, H - 140), GOLD, "#1a1405", 36);
  }
  footerBrand(ctx, d, W, H);
}

function tCountdown(ctx: CanvasRenderingContext2D, d: EventPoster, W: number, H: number) {
  paintBg(ctx, W, H, "stars", d.color, d.color, 12);
  const dp = dateParts(d.date);
  ctx.textAlign = "center";
  let y = 110;
  ctx.fillStyle = "#fff";
  spaced(ctx, 5);
  fit(ctx, up(d.title), W - 160, 54);
  ctx.fillText(up(d.title), W / 2, y);
  spaced(ctx, 0);
  if (d.subtitle) {
    ctx.fillStyle = GOLD;
    fit(ctx, d.subtitle, W - 220, 40, BODY, "italic 800");
    ctx.fillText(d.subtitle, W / 2, y + 56);
  }
  y += 100;
  if (dp) {
    const big = Math.min(H * 0.34, 560);
    metalText(ctx, dp.day, W / 2, y + big * 0.9, big, { tint: "#f7d67a", glow: "rgba(242,201,76,.5)" });
    y += big * 0.95;
    ctx.fillStyle = "#fff";
    ctx.font = `800 96px ${COND}`;
    spaced(ctx, 12);
    ctx.fillText(dp.month, W / 2, y + 80);
    spaced(ctx, 0);
    y += 110;
    ctx.fillStyle = "rgba(255,255,255,.8)";
    ctx.font = `800 34px ${BODY}`;
    ctx.fillText([dp.weekday, time12(d.time)].filter(Boolean).join(" · "), W / 2, y + 20);
    y += 50;
  }
  const lines = infoLines(d);
  const artH = H - y - 90 - lines.length * 44;
  if (artH > 140) {
    if (d.hero) hero(ctx, d.hero, W * 0.25, y + 10, W * 0.5, artH - 20, alpha(GOLD, 0.6), d.heroCut);
    else art(ctx, d.heroArt, W / 2, y + 20, artH - 40);
    y += artH;
  }
  lines.forEach((l) => {
    ctx.fillStyle = "rgba(255,255,255,.9)";
    fit(ctx, up(l), W - 160, 28, BODY, 800);
    ctx.fillText(up(l), W / 2, y);
    y += 44;
  });
  footerBrand(ctx, d, W, H);
}

// ── Match families ──────────────────────────────────────────────────────────
interface MTheme {
  bg: Bg;
  shape: Shape;
  vs: "metal" | "neon" | "burst" | "dark";
  head: TitleStyle;
  glow: string;
  seed: number;
}
const M_THEMES: Record<string, MTheme> = {
  "m-neon": { bg: "neon", shape: "hex", vs: "neon", head: "neon", glow: "#ff2bd6", seed: 3 },
  "m-sunset": { bg: "stadium-warm", shape: "circle", vs: "metal", head: "metal", glow: "rgba(255,170,80,.8)", seed: 14 },
  "m-carbon": { bg: "carbon", shape: "shield", vs: "metal", head: "gold", glow: "rgba(0,0,0,.6)", seed: 5 },
  "m-pop": { bg: "split", shape: "circle", vs: "burst", head: "metal", glow: "rgba(0,0,0,.5)", seed: 6 },
  "m-white": { bg: "white", shape: "rounded", vs: "dark", head: "dark", glow: "rgba(0,0,0,0)", seed: 1 },
  "m-stars": { bg: "stars", shape: "hex", vs: "metal", head: "gold", glow: "rgba(242,201,76,.5)", seed: 10 },
};

function shapedBadge(ctx: CanvasRenderingContext2D, s: MatchSide, shape: Shape, cx: number, cy: number, r: number, ring: string) {
  if (shape === "circle") return badge(ctx, s.logo, s.short, s.color, cx, cy, r);
  const h = shape === "shield" ? r * 2.3 : r * 2;
  const x = cx - r, y = cy - h / 2;
  const p = shapePath(shape, x, y, r * 2, h);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.5)";
  ctx.shadowBlur = r * 0.3;
  ctx.fillStyle = "#fff";
  ctx.fill(p);
  ctx.restore();
  ctx.save();
  ctx.clip(p);
  if (s.logo) cover(ctx, s.logo, x, y, r * 2, h, 0.5);
  else {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, lighten(s.color, 0.15));
    g.addColorStop(1, darken(s.color, 0.4));
    ctx.fillStyle = g;
    ctx.fillRect(x, y, r * 2, h);
    ctx.fillStyle = luminance(s.color) > 0.6 ? "#111" : "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    fit(ctx, up(s.short), r * 1.4, r * 0.8);
    ctx.fillText(up(s.short), cx, cy + r * 0.05);
    ctx.textBaseline = "alphabetic";
  }
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = ring;
  ctx.lineWidth = r * 0.07;
  ctx.shadowColor = ring;
  ctx.shadowBlur = ring === GOLD ? 0 : 25;
  ctx.stroke(p);
  ctx.restore();
}

function vsMark(ctx: CanvasRenderingContext2D, style: MTheme["vs"], cx: number, cy: number, r: number) {
  if (style === "metal") return vs(ctx, cx, cy, r);
  ctx.save();
  ctx.textAlign = "center";
  ctx.font = `800 ${r * 1.15}px ${COND}`;
  if (style === "neon") {
    ctx.shadowColor = "#00e5ff";
    ctx.shadowBlur = 40;
    ctx.strokeStyle = "#00e5ff";
    ctx.lineWidth = 5;
    ctx.strokeText("VS", cx, cy + r * 0.4);
    ctx.fillStyle = "#fff";
    ctx.fillText("VS", cx, cy + r * 0.4);
  } else if (style === "burst") {
    const p = new Path2D();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2, rr2 = i % 2 ? r * 0.85 : r * 1.25;
      const x = cx + Math.cos(a) * rr2, y = cy + Math.sin(a) * rr2;
      if (i) p.lineTo(x, y);
      else p.moveTo(x, y);
    }
    p.closePath();
    ctx.fillStyle = GOLD;
    ctx.shadowColor = "rgba(0,0,0,.5)";
    ctx.shadowBlur = 20;
    ctx.fill(p);
    ctx.shadowBlur = 0;
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#1a1405";
    ctx.stroke(p);
    ctx.fillStyle = "#1a1405";
    ctx.fillText("VS", cx, cy + r * 0.38);
  } else {
    ctx.fillStyle = "#0f172a";
    ctx.fillText("VS", cx, cy + r * 0.38);
  }
  ctx.restore();
}

function mTheme(ctx: CanvasRenderingContext2D, d: EventPoster, W: number, H: number, th: MTheme) {
  const [a, b] = sides(d);
  paintBg(ctx, W, H, th.bg, a.color, b.color, th.seed);
  const light = lightBg(th.bg);
  ctx.textAlign = "center";
  let y = 100;
  if (d.title) {
    ctx.fillStyle = light ? "#ffffff" : "rgba(255,255,255,.9)";
    spaced(ctx, 5);
    fit(ctx, up(d.title), W - 160, 34);
    ctx.fillText(up(d.title), W / 2, y);
    spaced(ctx, 0);
  }
  const head = d.subtitle ? up(d.subtitle) : "MATCH DAY";
  const hs = fit(ctx, head, W - 140, 170);
  styledText(ctx, head, W / 2, y + 30 + hs * 0.85, hs, th.head, th.glow, "#ffffff");
  y += 30 + hs + 40;
  const lines = infoLines(d);
  const footerH = 80 + lines.length * 44 + 90;
  const top = y, bot = H - footerH - 110;
  const cy = (top + bot) / 2;
  const ring = th.vs === "neon" ? "#00e5ff" : GOLD;
  const useCap = d.capCut && a.captain && b.captain;
  if (useCap) {
    hero(ctx, a.captain!, -W * 0.02, top - 20, W * 0.52, bot - top + 80, alpha(lighten(a.color, 0.3), 0.9), true);
    hero(ctx, b.captain!, W * 0.5, top - 20, W * 0.52, bot - top + 80, alpha(lighten(b.color, 0.3), 0.9), true);
  } else {
    const r = Math.min(165, (bot - top) * 0.36);
    shapedBadge(ctx, a, th.shape, W * 0.25, cy, r, ring);
    shapedBadge(ctx, b, th.shape, W * 0.75, cy, r, ring);
  }
  vsMark(ctx, th.vs, W / 2, cy, 85);
  const nameY = bot + 80;
  for (const [s, x] of [[a, W * 0.25], [b, W * 0.75]] as const) {
    ctx.fillStyle = light ? "#0f172a" : "#fff";
    fit(ctx, up(s.name), W * 0.44, 60);
    ctx.fillText(up(s.name), x, nameY);
  }
  let fy = H - footerH + 20;
  const dp = dateParts(d.date);
  const t = [dp ? `${dp.weekday} ${dp.day} ${dp.month}` : "", time12(d.time)].filter(Boolean).join(" · ");
  if (t) {
    chip(ctx, t, W / 2, fy, GOLD, "#1a1405", 32);
    fy += 100;
  }
  lines.forEach((l) => {
    ctx.fillStyle = light ? "#334155" : "rgba(255,255,255,.9)";
    fit(ctx, up(l), W - 160, 28, BODY, 800);
    ctx.fillText(up(l), W / 2, fy);
    fy += 42;
  });
  footerBrand(ctx, d, W, H - (light ? 20 : 0), light ? "rgba(15,23,42,.6)" : undefined);
}

function mTicket(ctx: CanvasRenderingContext2D, d: EventPoster, W: number, H: number) {
  const [a, b] = sides(d);
  paintBg(ctx, W, H, "rays", a.color);
  ctx.textAlign = "center";
  const head = d.subtitle ? up(d.subtitle) : "MATCH DAY";
  const hs = fit(ctx, head, W - 160, 150);
  metalText(ctx, head, W / 2, 80 + hs * 0.85, hs, { tint: "#f7d67a", glow: "rgba(0,0,0,.5)" });
  // ticket
  const tw = W - 120, th = Math.min(H * 0.55, 760), tx = 60, ty = 80 + hs + 60;
  const stubH = th * 0.3;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.5)";
  ctx.shadowBlur = 40;
  ctx.fillStyle = "#fffaf0";
  ctx.beginPath();
  ctx.roundRect(tx, ty, tw, th, 28);
  ctx.fill();
  ctx.restore();
  // notches + perforation
  const py = ty + th - stubH;
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.beginPath();
  ctx.arc(tx, py, 30, 0, Math.PI * 2);
  ctx.arc(tx + tw, py, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "rgba(0,0,0,.25)";
  ctx.setLineDash([14, 12]);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(tx + 40, py);
  ctx.lineTo(tx + tw - 40, py);
  ctx.stroke();
  ctx.setLineDash([]);
  // top band
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(tx, ty, tw, 90, [28, 28, 0, 0]);
  ctx.clip();
  const g = ctx.createLinearGradient(tx, 0, tx + tw, 0);
  g.addColorStop(0, a.color);
  g.addColorStop(1, b.color);
  ctx.fillStyle = g;
  ctx.fillRect(tx, ty, tw, 90);
  ctx.restore();
  ctx.fillStyle = "#fff";
  spaced(ctx, 4);
  fit(ctx, up(d.title || "Cricket match"), tw - 80, 36);
  ctx.textBaseline = "middle";
  ctx.fillText(up(d.title || "Cricket match"), W / 2, ty + 47);
  ctx.textBaseline = "alphabetic";
  spaced(ctx, 0);
  const cy = ty + 90 + (th - stubH - 90) * 0.42;
  const r = Math.min(120, (th - stubH - 90) * 0.28);
  badge(ctx, a.logo, a.short, a.color, tx + tw * 0.22, cy, r);
  badge(ctx, b.logo, b.short, b.color, tx + tw * 0.78, cy, r);
  ctx.fillStyle = "#0f172a";
  ctx.font = `800 90px ${COND}`;
  ctx.fillText("VS", W / 2, cy + 32);
  for (const [s, x] of [[a, tx + tw * 0.22], [b, tx + tw * 0.78]] as const) {
    ctx.fillStyle = "#0f172a";
    fit(ctx, up(s.name), tw * 0.4, 46);
    ctx.fillText(up(s.name), x, cy + r + 60);
  }
  // stub
  const dp = dateParts(d.date);
  const cols = [
    ["DATE", dp ? `${dp.day} ${dp.month.slice(0, 3)}` : "TBA"],
    ["TIME", time12(d.time) || "TBA"],
    ["DAY", dp ? dp.weekday.slice(0, 3) : "-"],
  ];
  cols.forEach(([k, v], i) => {
    const x = tx + (tw / 3) * (i + 0.5);
    ctx.fillStyle = "#64748b";
    ctx.font = `800 24px ${BODY}`;
    ctx.fillText(k, x, py + stubH * 0.38);
    ctx.fillStyle = "#0f172a";
    fit(ctx, v, tw / 3 - 30, 52);
    ctx.fillText(v, x, py + stubH * 0.78);
  });
  let fy = ty + th + 70;
  infoLines(d).forEach((l) => {
    ctx.fillStyle = "#fff";
    fit(ctx, up(l), W - 160, 30, BODY, 800);
    ctx.fillText(up(l), W / 2, fy);
    fy += 44;
  });
  footerBrand(ctx, d, W, H);
}

function mToday(ctx: CanvasRenderingContext2D, d: EventPoster, W: number, H: number) {
  const [a, b] = sides(d);
  paintBg(ctx, W, H, "stadium-team", a.color, b.color, 17);
  const dp = dateParts(d.date);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  spaced(ctx, 5);
  fit(ctx, up(d.title), W - 160, 34);
  ctx.fillText(up(d.title), W / 2, 90);
  spaced(ctx, 0);
  const word = d.subtitle ? up(d.subtitle) : dp ? dp.weekday : "TODAY";
  const ws = fit(ctx, word, W - 80, 260);
  ctx.save();
  ctx.font = `800 ${ws}px ${COND}`;
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#fff";
  ctx.shadowColor = alpha(GOLD, 0.8);
  ctx.shadowBlur = 30;
  ctx.strokeText(word, W / 2, 120 + ws * 0.85);
  ctx.restore();
  let y = 120 + ws + 40;
  const t = time12(d.time);
  if (t) {
    metalText(ctx, t, W / 2, y + 150, 180, { tint: "#f7d67a", glow: "rgba(0,0,0,.6)" });
    y += 200;
  }
  if (dp) {
    ctx.fillStyle = "#fff";
    ctx.font = `800 40px ${COND}`;
    spaced(ctx, 4);
    ctx.fillText(`${dp.day} ${dp.month} ${dp.year}`, W / 2, y + 20);
    spaced(ctx, 0);
    y += 60;
  }
  const lines = infoLines(d);
  const rest = H - y - 90 - lines.length * 44;
  const r = Math.min(130, rest * 0.3);
  const cy = y + r + 30;
  badge(ctx, a.logo, a.short, a.color, W * 0.27, cy, r);
  badge(ctx, b.logo, b.short, b.color, W * 0.73, cy, r);
  vs(ctx, W / 2, cy, 70);
  for (const [s, x] of [[a, W * 0.27], [b, W * 0.73]] as const) {
    ctx.fillStyle = "#fff";
    fit(ctx, up(s.name), W * 0.42, 48);
    ctx.fillText(up(s.name), x, cy + r + 60);
  }
  let fy = cy + r + 130;
  lines.forEach((l) => {
    ctx.fillStyle = "rgba(255,255,255,.9)";
    fit(ctx, up(l), W - 160, 28, BODY, 800);
    ctx.fillText(up(l), W / 2, fy);
    fy += 42;
  });
  footerBrand(ctx, d, W, H);
}

function mFinal(ctx: CanvasRenderingContext2D, d: EventPoster, W: number, H: number) {
  const [a, b] = sides(d);
  paintBg(ctx, W, H, "rays", "#3b2a06");
  sparkles(ctx, W, H, GOLD, 23, 80);
  ctx.textAlign = "center";
  ctx.fillStyle = alpha(GOLD, 0.95);
  spaced(ctx, 5);
  fit(ctx, up(d.title), W - 160, 34);
  ctx.fillText(up(d.title), W / 2, 100);
  spaced(ctx, 0);
  const head = d.subtitle ? up(d.subtitle) : "THE FINAL";
  const hs = fit(ctx, head, W - 140, 190);
  metalText(ctx, head, W / 2, 130 + hs * 0.85, hs, { tint: "#f7d67a", glow: "rgba(242,201,76,.6)" });
  const lines = infoLines(d);
  const top = 130 + hs + 30, bot = H - 140 - lines.length * 44 - 90;
  const th = Math.min((bot - top) * 0.75, 520);
  art(ctx, "trophy", W / 2, top, th);
  const by = top + th + 10;
  const r = Math.min(110, (bot - by) * 0.4 + 60);
  badge(ctx, a.logo, a.short, a.color, W * 0.2, top + th * 0.62, r);
  badge(ctx, b.logo, b.short, b.color, W * 0.8, top + th * 0.62, r);
  for (const [s, x] of [[a, W * 0.2], [b, W * 0.8]] as const) {
    ctx.fillStyle = "#fff";
    fit(ctx, up(s.name), W * 0.36, 44);
    ctx.fillText(up(s.name), x, top + th * 0.62 + r + 50);
  }
  ctx.fillStyle = "#fff";
  ctx.font = `800 64px ${COND}`;
  ctx.fillText("VS", W / 2, by + 60);
  let fy = by + 120;
  const dp = dateParts(d.date);
  const t = [dp ? `${dp.weekday} ${dp.day} ${dp.month}` : "", time12(d.time)].filter(Boolean).join(" · ");
  if (t) {
    chip(ctx, t, W / 2, fy, GOLD, "#1a1405", 32);
    fy += 100;
  }
  lines.forEach((l) => {
    ctx.fillStyle = "rgba(255,255,255,.9)";
    fit(ctx, up(l), W - 160, 28, BODY, 800);
    ctx.fillText(up(l), W / 2, fy);
    fy += 42;
  });
  footerBrand(ctx, d, W, H);
  void ball;
}
