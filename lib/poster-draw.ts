/** Squad poster renderer (canvas). Layout fits any squad size automatically. */
import { badge, metalText, sparkles, stadium, alpha as al } from "@/lib/poster-bg";

export type Pic = HTMLImageElement | HTMLCanvasElement;
export type Design = "board" | "spotlight" | "floodlit" | "gold";
export type PosterSize = "post" | "story";

export interface PosterPlayer {
  name: string;
  tag: string | null; // "C", "VC", "WK", "C, WK"
  captain: boolean;
  photo: Pic | null;
}

export interface PosterData {
  team: string;
  short: string;
  color: string;
  event: string | null;
  city: string | null;
  logo: Pic | null;
  glyph: Pic | null;
  players: PosterPlayer[];
  /** photos are cut-outs (transparent background) */
  cut: boolean;
}

const COND = '"Barlow Condensed", "Arial Narrow", sans-serif';
const BODY = '"Manrope Variable", "Manrope", system-ui, sans-serif';
const GOLD = "#F2C94C";

export const POSTER_SIZE: Record<PosterSize, [number, number]> = { post: [1080, 1350], story: [1080, 1920] };

// ── colour helpers ──────────────────────────────────────────────────────────
function rgb(hex: string): [number, number, number] {
  const h = /^#?([0-9a-f]{6})$/i.exec(hex)?.[1] ?? "0b5b3f";
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function mix(hex: string, to: [number, number, number], t: number): string {
  const [r, g, b] = rgb(hex);
  return `rgb(${Math.round(r + (to[0] - r) * t)},${Math.round(g + (to[1] - g) * t)},${Math.round(b + (to[2] - b) * t)})`;
}
const darken = (h: string, t: number) => mix(h, [0, 0, 0], t);
const lighten = (h: string, t: number) => mix(h, [255, 255, 255], t);
function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** A deep, readable version of the team colour for panels and frames */
function deep(hex: string) {
  const l = luminance(hex);
  return l > 0.45 ? darken(hex, 0.55) : l > 0.3 ? darken(hex, 0.3) : hex;
}

// ── drawing helpers ─────────────────────────────────────────────────────────
function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Draw a picture to fill the box (crop), keeping faces near the top in view. */
function cover(ctx: CanvasRenderingContext2D, img: Pic, x: number, y: number, w: number, h: number, anchorY = 0.25) {
  const s = Math.max(w / img.width, h / img.height);
  const dw = img.width * s, dh = img.height * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) * anchorY, dw, dh);
}

const SIL_BODY = new Path2D("M8 110 C10 82 28 74 50 74 C72 74 90 82 92 110Z");
const SIL_V = new Path2D("M40 74 L50 88 L60 74Z");
const SIL_NECK = new Path2D("M42 56 h16 v14 a6 6 0 0 1 -6 6 h-4 a6 6 0 0 1 -6 -6Z");
const SIL_HAIR = new Path2D("M33 42 C32 22 68 20 67 40 C64 30 40 28 33 42Z");
const SKIN = ["#8d5a3b", "#a8744f", "#6e452c", "#c08a63", "#9a6644"];

/** Placeholder player (no photo yet) in the team's shirt colour */
function silhouette(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, jersey: string, i: number) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const s = Math.max(w / 100, h / 110);
  ctx.translate(x + (w - 100 * s) / 2, y + h - 110 * s);
  ctx.scale(s, s);
  ctx.fillStyle = jersey;
  ctx.fill(SIL_BODY);
  ctx.fillStyle = "rgba(255,255,255,.9)";
  ctx.fill(SIL_V);
  ctx.fillStyle = SKIN[i % SKIN.length];
  ctx.fill(SIL_NECK);
  ctx.beginPath();
  ctx.ellipse(50, 44, 17, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1b1410";
  ctx.fill(SIL_HAIR);
  ctx.restore();
}

/** Largest font size (≤ size) that fits the width */
function fit(ctx: CanvasRenderingContext2D, text: string, maxW: number, size: number, family = COND, weight = 800) {
  let s = size;
  do {
    ctx.font = `${weight} ${s}px ${family}`;
    if (ctx.measureText(text).width <= maxW) break;
    s -= 1;
  } while (s > 9);
  return s;
}

/** Wrap words into at most `max` lines that fit maxW at the given font */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number, max: number): string[] {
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
  if (lines.length > max) return [...lines.slice(0, max - 1), lines.slice(max - 1).join(" ")];
  return lines;
}

function spaced(ctx: CanvasRenderingContext2D, px: number) {
  try {
    (ctx as unknown as { letterSpacing: string }).letterSpacing = `${px}px`;
  } catch {
    /* older webview */
  }
}

function nameLines(p: PosterPlayer): [string, string] {
  const parts = p.name.trim().toUpperCase().split(/\s+/);
  const tag = p.tag ? ` (${p.tag})` : "";
  if (parts.length === 1) return [parts[0] + tag, ""];
  return [parts[0], parts.slice(1).join(" ") + tag];
}

/** The player's picture inside a box: cut-out on a soft team-colour backdrop, or the photo itself. */
function playerPic(ctx: CanvasRenderingContext2D, d: PosterData, p: PosterPlayer, i: number, x: number, y: number, w: number, h: number, backdrop: boolean) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  if (backdrop) {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, lighten(d.color, 0.75));
    g.addColorStop(1, lighten(d.color, 0.35));
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  }
  if (p.photo) cover(ctx, p.photo, x, y, w, h, d.cut ? 1 : 0.25);
  else silhouette(ctx, x, y, w, h, deep(d.color), i);
  ctx.restore();
}

// ── Design A: photos pinned on a team sheet ────────────────────────────────
function board(ctx: CanvasRenderingContext2D, d: PosterData, W: number, H: number) {
  const team = deep(d.color);
  const ink = luminance(d.color) > 0.45 ? darken(d.color, 0.7) : darken(team, 0.25);
  // wood
  const wood = ctx.createLinearGradient(0, 0, W, H);
  wood.addColorStop(0, "#4a3424");
  wood.addColorStop(1, "#2c1f15");
  ctx.fillStyle = wood;
  ctx.fillRect(0, 0, W, H);
  // paper
  const P = { x: 40, y: 40, w: W - 80, h: H - 80 };
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.5)";
  ctx.shadowBlur = 50;
  ctx.shadowOffsetY = 25;
  rr(ctx, P.x, P.y, P.w, P.h, 12);
  ctx.fillStyle = "#efe6d4";
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "rgba(120,90,50,.08)";
  for (let yy = P.y + 3; yy < P.y + P.h; yy += 6) for (let xx = P.x + 3; xx < P.x + P.w; xx += 6) ctx.fillRect(xx, yy, 1.2, 1.2);

  // pennant
  const pw = 210, ph = H > 1500 ? 660 : 560;
  const px = P.x + P.w - 18 - pw, py = P.y;
  const pen = new Path2D();
  pen.moveTo(px, py);
  pen.lineTo(px + pw, py);
  pen.lineTo(px + pw, py + ph);
  pen.lineTo(px + pw / 2, py + ph * 0.88);
  pen.lineTo(px, py + ph);
  pen.closePath();
  const pg = ctx.createLinearGradient(0, py, 0, py + ph);
  pg.addColorStop(0, team);
  pg.addColorStop(1, darken(team, 0.35));
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.3)";
  ctx.shadowBlur = 20;
  ctx.fillStyle = pg;
  ctx.fill(pen);
  ctx.restore();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 5;
  ctx.stroke(pen);
  let ty = py + 50;
  if (d.logo) {
    const s = 120;
    ctx.save();
    rr(ctx, px + (pw - s) / 2, ty, s, s, 26);
    ctx.clip();
    cover(ctx, d.logo, px + (pw - s) / 2, ty, s, s, 0.5);
    ctx.restore();
    ty += s + 26;
  } else if (d.glyph) {
    const s = 120;
    ctx.drawImage(d.glyph, px + (pw - s) / 2, ty, s, (s * d.glyph.height) / d.glyph.width);
    ty += (s * d.glyph.height) / d.glyph.width + 26;
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = "rgba(255,255,255,.85)";
  if (d.event) {
    ctx.font = `800 22px ${COND}`;
    spaced(ctx, 2);
    for (const l of wrap(ctx, d.event.toUpperCase(), pw - 30, 2)) {
      fit(ctx, l, pw - 24, 22);
      ctx.fillText(l, px + pw / 2, ty);
      ty += 26;
    }
    spaced(ctx, 0);
    ty += 16;
  }
  ctx.fillStyle = "#fff";
  ctx.font = `800 50px ${COND}`;
  for (const l of wrap(ctx, d.team.toUpperCase(), pw - 26, 3)) {
    const s = fit(ctx, l, pw - 24, 50);
    ctx.fillText(l, px + pw / 2, ty);
    ty += s * 0.98;
  }
  ctx.fillStyle = GOLD;
  ctx.font = `800 50px ${COND}`;
  ctx.fillText("SQUAD", px + pw / 2, ty);

  // grid
  const N = d.players.length;
  const x0 = P.x + 30, right = P.x + P.w - 30, top = P.y + 60, bottom = P.y + P.h - 80;
  const blockX = px - 16, blockY = py + ph + 12;
  let best: { s: number; rows: { y: number; n: number; avail: number }[] } | null = null;
  for (let s = 300; s >= 60 && !best; s -= 2) {
    const ch = s * 1.13 + s * 0.42, gx = s * 0.1, gy = s * 0.1;
    const rows: { y: number; n: number; avail: number }[] = [];
    let y = top, i = 0, ok = true;
    while (i < N) {
      const avail = y < blockY ? blockX - x0 : right - x0;
      const cols = Math.floor((avail + gx) / (s + gx));
      if (cols < 1) {
        ok = false;
        break;
      }
      const n = Math.min(cols, N - i);
      rows.push({ y, n, avail });
      i += n;
      y += ch + gy;
    }
    if (ok && y - gy <= bottom) best = { s, rows };
  }
  if (!best) return;
  const { s, rows } = best;
  const ch = s * 1.13 + s * 0.42, gx = s * 0.1;
  const used = rows.length ? rows[rows.length - 1].y + ch - top : 0;
  const spare = Math.max(0, bottom - top - used);
  const step = Math.min(120, spare / (rows.length + 1));
  let k = 0;
  rows.forEach((r, ri) => {
    const rowW = r.n * s + (r.n - 1) * gx;
    const sx = x0 + (r.avail - rowW) / 2;
    const ry = r.y + step * (ri + 1);
    for (let c = 0; c < r.n; c++, k++) {
      const p = d.players[k];
      const x = sx + c * (s + gx), fh = s * 1.13;
      const tilt = [-2, 1.5, -1, 2, -1.5][k % 5] * (Math.PI / 180);
      ctx.save();
      ctx.translate(x + s / 2, ry + fh / 2);
      ctx.rotate(tilt);
      ctx.shadowColor = "rgba(0,0,0,.28)";
      ctx.shadowBlur = s * 0.12;
      ctx.shadowOffsetY = s * 0.05;
      ctx.fillStyle = "#fff";
      ctx.fillRect(-s / 2, -fh / 2, s, fh);
      ctx.shadowColor = "transparent";
      const pad = s * 0.06;
      playerPic(ctx, d, p, k, -s / 2 + pad, -fh / 2 + pad, s - pad * 2, fh - pad * 2, true);
      ctx.strokeStyle = team;
      ctx.lineWidth = s * 0.032;
      ctx.strokeRect(-s / 2 + pad + ctx.lineWidth / 2, -fh / 2 + pad + ctx.lineWidth / 2, s - pad * 2 - ctx.lineWidth, fh - pad * 2 - ctx.lineWidth);
      ctx.restore();
      const [l1, l2] = nameLines(p);
      ctx.fillStyle = ink;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const fs = Math.min(fit(ctx, l1, s * 1.08, s * 0.15), l2 ? fit(ctx, l2, s * 1.08, s * 0.15) : 999);
      ctx.font = `800 ${fs}px ${COND}`;
      ctx.fillText(l1, x + s / 2, ry + fh + s * 0.08);
      if (l2) ctx.fillText(l2, x + s / 2, ry + fh + s * 0.08 + fs * 1.02);
    }
  });
  // footer
  ctx.fillStyle = ink;
  ctx.globalAlpha = 0.55;
  ctx.font = `800 22px ${COND}`;
  spaced(ctx, 3);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("MADE WITH INNINGS", W / 2, P.y + P.h - 32);
  spaced(ctx, 0);
  ctx.globalAlpha = 1;
}

// ── Design B: captain spotlight ────────────────────────────────────────────
function spotlight(ctx: CanvasRenderingContext2D, d: PosterData, W: number, H: number) {
  const team = deep(d.color);
  const bg = ctx.createRadialGradient(W * 0.7, H * 0.18, 50, W * 0.6, H * 0.4, H);
  bg.addColorStop(0, "#1d2f7a");
  bg.addColorStop(0.55, "#0c1340");
  bg.addColorStop(1, "#070b26");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const capIdx = Math.max(0, d.players.findIndex((p) => p.captain));
  const cap = d.players[capIdx];
  const rest = d.players.filter((_, i) => i !== capIdx);

  // left panel with the captain
  const lw = Math.round(W * 0.31);
  const pg = ctx.createLinearGradient(0, 0, 0, H);
  pg.addColorStop(0, team);
  pg.addColorStop(1, darken(team, 0.45));
  ctx.fillStyle = pg;
  ctx.fillRect(0, 0, lw, H);
  if (cap) {
    const ph = H * 0.56, py = H * 0.15;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, lw, H);
    ctx.clip();
    if (cap.photo) {
      if (d.cut) cover(ctx, cap.photo, -lw * 0.25, py, lw * 1.5, ph, 1);
      else {
        cover(ctx, cap.photo, 0, py, lw, ph, 0.25);
        const f = ctx.createLinearGradient(0, py + ph * 0.6, 0, py + ph);
        f.addColorStop(0, "rgba(0,0,0,0)");
        f.addColorStop(1, darken(team, 0.3));
        ctx.fillStyle = f;
        ctx.fillRect(0, py + ph * 0.6, lw, ph * 0.4 + 2);
      }
    } else silhouette(ctx, -lw * 0.2, py, lw * 1.4, ph, lighten(d.color, 0.15), capIdx);
    ctx.restore();
    const parts = cap.name.toUpperCase().split(/\s+/);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#fff";
    let ny = H - (H > 1500 ? 260 : 200);
    const lines = parts.length > 1 ? [parts[0], parts.slice(1).join(" ")] : parts;
    const fs = Math.min(...lines.map((l) => fit(ctx, l, lw - 60, 76)));
    ctx.font = `800 ${fs}px ${COND}`;
    for (const l of lines) {
      ctx.fillText(l, 30, ny);
      ny += fs * 0.92;
    }
    ctx.fillStyle = GOLD;
    ctx.font = `800 32px ${COND}`;
    ctx.fillText(cap.tag?.includes("C") ? "(CAPTAIN)" : "", 30, ny + 8);
  }

  // header
  const rx = lw + 40, rw = W - rx - 40;
  const ls = 74;
  if (d.logo) {
    ctx.save();
    rr(ctx, W - 40 - ls, 40, ls, ls, 18);
    ctx.clip();
    cover(ctx, d.logo, W - 40 - ls, 40, ls, ls, 0.5);
    ctx.restore();
  } else {
    rr(ctx, W - 40 - ls, 40, ls, ls, 18);
    ctx.fillStyle = GOLD;
    ctx.fill();
    ctx.fillStyle = darken(team, 0.2);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    fit(ctx, d.short.toUpperCase(), ls - 14, 38);
    ctx.fillText(d.short.toUpperCase(), W - 40 - ls / 2, 40 + ls / 2 + 2);
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#fff";
  let y = 140;
  ctx.font = `800 112px ${COND}`;
  for (const l of wrap(ctx, d.team.toUpperCase(), rw, 2)) {
    const s = fit(ctx, l, rw, 112);
    ctx.fillText(l, rx, y);
    y += s * 0.92;
  }
  ctx.fillStyle = GOLD;
  ctx.font = `800 62px ${COND}`;
  ctx.fillText("SQUAD", rx, y + 4);
  y += 82;
  const strip = [d.event ? `FOR ${d.event.toUpperCase()}` : null, d.city?.toUpperCase()].filter(Boolean).join(" · ");
  if (strip) {
    const s = fit(ctx, strip, rw - 28, 24, BODY, 800);
    ctx.font = `800 ${s}px ${BODY}`;
    const tw = ctx.measureText(strip).width;
    ctx.fillStyle = GOLD;
    ctx.fillRect(rx, y, tw + 28, s + 18);
    ctx.fillStyle = "#1a1405";
    ctx.fillText(strip, rx + 14, y + 10);
    y += s + 18;
  }

  // grid of the rest
  const top = y + 50, bottom = H - 70 - 30, N = rest.length;
  let best: { s: number; cols: number } | null = null;
  for (let s = 240; s >= 60 && !best; s -= 2) {
    const gx = s * 0.12, ch = s * 1.22, gy = s * 0.18;
    const cols = Math.floor((rw + gx) / (s + gx));
    if (cols < 1) continue;
    const rows = Math.ceil(N / cols);
    if (rows * ch + (rows - 1) * gy <= bottom - top) best = { s, cols };
  }
  if (best && N) {
    const { s, cols } = best;
    const gx = s * 0.12, ch = s * 1.22, gy = s * 0.18;
    const rows = Math.ceil(N / cols);
    const spare = bottom - top - (rows * ch + (rows - 1) * gy);
    const oy = top + Math.min(spare / 2, 30);
    const gyy = gy + Math.min(40, spare / Math.max(1, rows));
    rest.forEach((p, i) => {
      const r = Math.floor(i / cols), c = i % cols;
      const x = rx + c * (s + gx);
      const yy = oy + r * (ch + gyy);
      // glow shape
      const g = ctx.createLinearGradient(x, yy, x + s, yy + s);
      g.addColorStop(0, GOLD);
      g.addColorStop(0.5, "#ff7a3d");
      g.addColorStop(1, "#e0479e");
      const z = new Path2D();
      const b = yy + s, t = yy + s * 0.25;
      z.moveTo(x + s * 0.08, b);
      z.lineTo(x + s * 0.08, t + s * 0.2);
      z.lineTo(x + s * 0.25, t);
      z.lineTo(x + s * 0.42, t + s * 0.18);
      z.lineTo(x + s * 0.58, t - s * 0.04);
      z.lineTo(x + s * 0.75, t + s * 0.16);
      z.lineTo(x + s * 0.92, t);
      z.lineTo(x + s * 0.92, b);
      z.closePath();
      ctx.fillStyle = g;
      ctx.fill(z);
      if (d.cut || !p.photo) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x - s * 0.1, yy - s * 0.1, s * 1.2, s * 1.1);
        ctx.clip();
        if (p.photo) cover(ctx, p.photo, x, yy, s, s, 1);
        else silhouette(ctx, x, yy, s, s, lighten(d.color, 0.1), i + 1);
        ctx.restore();
      } else {
        ctx.save();
        rr(ctx, x + s * 0.14, yy + s * 0.08, s * 0.72, s * 0.86, s * 0.08);
        ctx.clip();
        cover(ctx, p.photo, x + s * 0.14, yy + s * 0.08, s * 0.72, s * 0.86, 0.25);
        ctx.restore();
        rr(ctx, x + s * 0.14, yy + s * 0.08, s * 0.72, s * 0.86, s * 0.08);
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = s * 0.025;
        ctx.stroke();
      }
      // name ribbon
      const rh = s * 0.2, ry = yy + s - s * 0.02;
      const rb = new Path2D();
      rb.moveTo(x + s * 0.04, ry);
      rb.lineTo(x + s * 0.96, ry);
      rb.lineTo(x + s, ry + rh);
      rb.lineTo(x, ry + rh);
      rb.closePath();
      ctx.fillStyle = luminance(d.color) > 0.45 ? darken(d.color, 0.25) : lighten(team, 0.1);
      ctx.fill(rb);
      const label = `${p.name.toUpperCase()}${p.tag ? ` (${p.tag})` : ""}`;
      const fs = fit(ctx, label, s * 0.92, s * 0.12);
      ctx.font = `800 ${fs}px ${COND}`;
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, x + s / 2, ry + rh / 2 + 1);
    });
  }

  // footer
  ctx.fillStyle = "rgba(255,255,255,.2)";
  ctx.fillRect(lw, H - 70, W - lw, 2);
  ctx.fillStyle = "rgba(255,255,255,.8)";
  ctx.font = `800 24px ${COND}`;
  spaced(ctx, 2);
  const txt = "MADE WITH INNINGS · FREE ON GOOGLE PLAY";
  const tw = ctx.measureText(txt).width;
  const gh = 34, gw = d.glyph ? (gh * d.glyph.width) / d.glyph.height : 0;
  const sx = lw + (W - lw - tw - gw - 12) / 2;
  if (d.glyph) ctx.drawImage(d.glyph, sx, H - 35 - gh / 2, gw, gh);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(txt, sx + gw + 12, H - 34);
  spaced(ctx, 0);
}


/** Biggest card size that fits n cards (width s, height s*ar) in the box. */
function gridFit(n: number, w: number, h: number, ar: number, gap: number) {
  let best = { s: 40, cols: 1, rows: n };
  for (let cols = 1; cols <= Math.max(1, n); cols++) {
    const rows = Math.ceil(n / cols);
    const s = Math.min((w - (cols - 1) * gap) / cols, (h - (rows - 1) * gap) / rows / ar);
    if (s > best.s) best = { s, cols, rows };
  }
  return { ...best, s: Math.min(best.s, 280) };
}

function header(ctx: CanvasRenderingContext2D, d: PosterData, W: number, tint: string | undefined, glow: string, top: number) {
  ctx.textAlign = "center";
  let y = top;
  if (d.logo) {
    badge(ctx, d.logo, d.short, d.color, W / 2, y + 50, 52);
    y += 120;
  }
  ctx.font = `800 120px ${COND}`;
  const lines = wrap(ctx, d.team.toUpperCase(), W - 140, 2);
  for (const l of lines) {
    const sz = fit(ctx, l, W - 140, lines.length > 1 ? 96 : 120);
    y += sz * 0.86;
    metalText(ctx, l, W / 2, y, sz, { tint, glow });
    y += 4;
  }
  ctx.fillStyle = GOLD;
  ctx.font = `800 54px ${COND}`;
  spaced(ctx, 10);
  ctx.fillText("SQUAD", W / 2, y + 56);
  spaced(ctx, 0);
  y += 70;
  const strip = [d.event, d.city].filter(Boolean).join(" · ").toUpperCase();
  if (strip) {
    ctx.fillStyle = "rgba(255,255,255,.85)";
    spaced(ctx, 3);
    fit(ctx, strip, W - 160, 26, BODY, 800);
    ctx.fillText(strip, W / 2, y + 26);
    spaced(ctx, 0);
    y += 34;
  }
  return y;
}

function brandLine(ctx: CanvasRenderingContext2D, d: PosterData, W: number, y: number) {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,.75)";
  ctx.font = `800 22px ${COND}`;
  spaced(ctx, 3);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const t = "MADE WITH INNINGS";
  const tw = ctx.measureText(t).width;
  if (d.glyph) {
    const h = 28, w = (h * d.glyph.width) / d.glyph.height;
    ctx.drawImage(d.glyph, W / 2 - tw / 2 - w - 10, y - h / 2, w, h);
  }
  ctx.fillText(t, W / 2, y);
  ctx.restore();
}

// ── Design C: floodlit stadium with glass cards ────────────────────────────
function floodlit(ctx: CanvasRenderingContext2D, d: PosterData, W: number, H: number) {
  stadium(ctx, W, H, { sky: luminance(d.color) > 0.4 ? darken(d.color, 0.5) : d.color, glow: GOLD, seed: 13, horizon: 0.34, lights: 2 });
  const y0 = header(ctx, d, W, undefined, al(GOLD, 0.6), 50);
  const N = d.players.length;
  const top = y0 + 30, bottom = H - 80, gap = 16;
  const g = gridFit(N, W - 80, bottom - top, 1.28, gap);
  const rowsW = (c: number) => c * g.s + (c - 1) * gap;
  d.players.forEach((p, i) => {
    const r = Math.floor(i / g.cols), c = i % g.cols;
    const inRow = r === g.rows - 1 ? N - r * g.cols : g.cols;
    const x = (W - rowsW(inRow)) / 2 + c * (g.s + gap);
    const y = top + r * (g.s * 1.28 + gap) + Math.max(0, (bottom - top - (g.rows * g.s * 1.28 + (g.rows - 1) * gap)) / 2);
    const s = g.s, h = s * 1.28;
    ctx.save();
    rr(ctx, x, y, s, h, s * 0.08);
    ctx.fillStyle = "rgba(255,255,255,.08)";
    ctx.fill();
    ctx.clip();
    const lg = ctx.createLinearGradient(x, y, x, y + h);
    lg.addColorStop(0, al(GOLD, 0.25));
    lg.addColorStop(0.6, "rgba(0,0,0,0)");
    ctx.fillStyle = lg;
    ctx.fillRect(x, y, s, h);
    if (p.photo) cover(ctx, p.photo, x, y, s, h * 0.8, d.cut ? 1 : 0.25);
    else silhouette(ctx, x, y + h * 0.05, s, h * 0.75, lighten(d.color, 0.05), i);
    const sh = ctx.createLinearGradient(0, y + h * 0.55, 0, y + h);
    sh.addColorStop(0, "rgba(0,0,0,0)");
    sh.addColorStop(1, "rgba(0,0,0,.9)");
    ctx.fillStyle = sh;
    ctx.fillRect(x, y + h * 0.5, s, h * 0.5);
    ctx.restore();
    rr(ctx, x, y, s, h, s * 0.08);
    ctx.strokeStyle = al(GOLD, p.captain ? 0.95 : 0.45);
    ctx.lineWidth = p.captain ? 4 : 2;
    ctx.stroke();
    const [l1, l2] = nameLines(p);
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff";
    const fs = Math.min(fit(ctx, l1, s * 0.9, s * 0.14), l2 ? fit(ctx, l2, s * 0.9, s * 0.14) : 999);
    ctx.font = `800 ${fs}px ${COND}`;
    ctx.fillText(l1, x + s / 2, y + h - (l2 ? fs * 1.25 : fs * 0.45));
    if (l2) {
      ctx.fillStyle = GOLD;
      ctx.fillText(l2, x + s / 2, y + h - fs * 0.3);
    }
  });
  brandLine(ctx, d, W, H - 40);
}

// ── Design D: team colour with gold frame and round photos ─────────────────
function goldFrame(ctx: CanvasRenderingContext2D, d: PosterData, W: number, H: number) {
  const base = luminance(d.color) > 0.4 ? darken(d.color, 0.6) : d.color;
  const g = ctx.createRadialGradient(W / 2, H * 0.3, 40, W / 2, H * 0.5, H);
  g.addColorStop(0, lighten(base, 0.12));
  g.addColorStop(0.6, darken(base, 0.45));
  g.addColorStop(1, darken(base, 0.8));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H * 0.12);
  for (let i = 0; i < 28; i++) {
    ctx.rotate((Math.PI * 2) / 28);
    ctx.fillStyle = i % 2 ? "rgba(242,201,76,.06)" : "rgba(242,201,76,.015)";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-70, H * 1.2);
    ctx.lineTo(70, H * 1.2);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = al(GOLD, 0.85);
  ctx.lineWidth = 4;
  ctx.strokeRect(30, 30, W - 60, H - 60);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(44, 44, W - 88, H - 88);
  const y0 = header(ctx, d, W, "#f7d67a", "rgba(0,0,0,.5)", 70);
  const N = d.players.length;
  const top = y0 + 36, bottom = H - 100, gap = 18;
  const gf = gridFit(N, W - 140, bottom - top, 1.32, gap);
  const s = Math.min(gf.s, 230);
  const rowH = s * 1.32;
  const usedH = gf.rows * rowH + (gf.rows - 1) * gap;
  d.players.forEach((p, i) => {
    const r = Math.floor(i / gf.cols), c = i % gf.cols;
    const inRow = r === gf.rows - 1 ? N - r * gf.cols : gf.cols;
    const x = (W - (inRow * s + (inRow - 1) * gap)) / 2 + c * (s + gap);
    const y = top + (bottom - top - usedH) / 2 + r * (rowH + gap);
    const cx = x + s / 2, cy = y + s / 2, rad = s * 0.46;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.5)";
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fillStyle = lighten(d.color, 0.55);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.clip();
    if (p.photo) cover(ctx, p.photo, cx - rad, cy - rad, rad * 2, rad * 2, d.cut ? 1 : 0.25);
    else silhouette(ctx, cx - rad, cy - rad, rad * 2, rad * 2, base, i);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = p.captain ? 7 : 4;
    ctx.stroke();
    if (p.tag) {
      const t = p.tag;
      ctx.font = `800 ${Math.max(14, s * 0.11)}px ${BODY}`;
      const tw = ctx.measureText(t).width + 16;
      rr(ctx, cx - tw / 2, cy + rad - s * 0.09, tw, s * 0.15, s * 0.07);
      ctx.fillStyle = GOLD;
      ctx.fill();
      ctx.fillStyle = "#1a1405";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(t, cx, cy + rad - s * 0.015);
      ctx.textBaseline = "alphabetic";
    }
    const nm = p.name.toUpperCase();
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    fit(ctx, nm, s * 1.05, s * 0.13);
    ctx.fillText(nm, cx, y + s + s * 0.2);
  });
  sparkles(ctx, W, H, GOLD, 9, 30);
  brandLine(ctx, d, W, H - 62);
}

export function drawPoster(canvas: HTMLCanvasElement, d: PosterData, design: Design, size: PosterSize) {
  const [W, H] = POSTER_SIZE[size];
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, W, H);
  ctx.imageSmoothingQuality = "high";
  if (design === "board") board(ctx, d, W, H);
  else if (design === "spotlight") spotlight(ctx, d, W, H);
  else if (design === "floodlit") floodlit(ctx, d, W, H);
  else goldFrame(ctx, d, W, H);
}
