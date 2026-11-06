/** More backgrounds, frame shapes and cricket artwork for poster templates. */
import { GOLD, alpha, dp, darken, lighten, luminance, rng, sparkles, stadium, trophy, vignette, type Pic } from "@/lib/poster-bg";

export type Bg = "stadium-blue" | "stadium-warm" | "stadium-team" | "neon" | "carbon" | "pop" | "white" | "stars" | "split" | "rays";
export type Art = "trophy" | "bats" | "stumps" | "ball";

/** Paint one of the background styles. `a`/`b` are team colours. */
export function paintBg(ctx: CanvasRenderingContext2D, W: number, H: number, bg: Bg, a: string, b = a, seed = 5, band?: number) {
  if (bg === "stadium-blue") return stadium(ctx, W, H, { sky: "#1b4d6b", glow: "#7fd3ff", seed, horizon: 0.5, lightning: true });
  if (bg === "stadium-warm") return stadium(ctx, W, H, { sky: "#7a2e12", glow: "#ffb347", seed, horizon: 0.55, lights: 4 });
  if (bg === "stadium-team") return stadium(ctx, W, H, { sky: luminance(a) > 0.4 ? darken(a, 0.5) : a, glow: GOLD, seed, horizon: 0.45, lights: 4 });
  if (bg === "neon") return neon(ctx, W, H, seed);
  if (bg === "carbon") return carbon(ctx, W, H, a);
  if (bg === "pop") return pop(ctx, W, H, a);
  if (bg === "white") return white(ctx, W, H, a, band);
  if (bg === "stars") return stars(ctx, W, H, seed);
  if (bg === "split") return split(ctx, W, H, a, b);
  return rays(ctx, W, H, a);
}

function neon(ctx: CanvasRenderingContext2D, W: number, H: number, seed: number) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "#140a3a");
  g.addColorStop(0.5, "#0a0620");
  g.addColorStop(1, "#2a0838");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // perspective grid floor
  ctx.save();
  ctx.strokeStyle = "rgba(255,60,200,.28)";
  ctx.lineWidth = 2;
  const hz = H * 0.62;
  for (let i = -12; i <= 12; i++) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + i * 40, hz);
    ctx.lineTo(W / 2 + i * 220, H);
    ctx.stroke();
  }
  for (let k = 0; k < 12; k++) {
    const y = hz + (H - hz) * Math.pow(k / 11, 1.8);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.restore();
  // neon streaks
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const cols = ["#00e5ff", "#ff2bd6", "#8b5cff"];
  for (let i = 0; i < 6; i++) {
    ctx.strokeStyle = cols[i % 3];
    ctx.shadowColor = cols[i % 3];
    ctx.shadowBlur = 30;
    ctx.lineWidth = 4 - (i % 2) * 2;
    ctx.beginPath();
    const y = H * (0.08 + i * 0.09);
    ctx.moveTo(-40, y + 260);
    ctx.lineTo(W + 40, y - 120);
    ctx.globalAlpha = 0.45;
    ctx.stroke();
  }
  ctx.restore();
  const hzg = ctx.createRadialGradient(W / 2, hz, 0, W / 2, hz, W * 0.6);
  hzg.addColorStop(0, "rgba(255,43,214,.35)");
  hzg.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = hzg;
  ctx.fillRect(0, 0, W, H);
  sparkles(ctx, W, H, "#9fe8ff", seed, 60);
}

function carbon(ctx: CanvasRenderingContext2D, W: number, H: number, a: string) {
  ctx.fillStyle = "#121417";
  ctx.fillRect(0, 0, W, H);
  // weave
  for (let y = 0; y < H; y += 12)
    for (let x = 0; x < W; x += 12) {
      ctx.fillStyle = (x / 12 + y / 12) % 2 ? "#1a1d22" : "#0d0f12";
      ctx.fillRect(x, y, 12, 6);
      ctx.fillStyle = (x / 12 + y / 12) % 2 ? "#0d0f12" : "#1a1d22";
      ctx.fillRect(x, y + 6, 12, 6);
    }
  // team-colour slashes
  ctx.save();
  ctx.globalAlpha = 0.9;
  const c = luminance(a) < 0.12 ? lighten(a, 0.35) : a;
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.moveTo(W * 0.62, 0);
  ctx.lineTo(W * 0.78, 0);
  ctx.lineTo(W * 0.38, H);
  ctx.lineTo(W * 0.22, H);
  ctx.fill();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(W * 0.8, 0);
  ctx.lineTo(W * 0.83, 0);
  ctx.lineTo(W * 0.43, H);
  ctx.lineTo(W * 0.4, H);
  ctx.fill();
  ctx.restore();
  vignette(ctx, W, H, 0.6);
}

function pop(ctx: CanvasRenderingContext2D, W: number, H: number, a: string) {
  const base = luminance(a) > 0.6 ? darken(a, 0.25) : a;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);
  // burst rays
  ctx.save();
  ctx.translate(W / 2, H * 0.45);
  for (let i = 0; i < 32; i++) {
    ctx.rotate((Math.PI * 2) / 32);
    ctx.fillStyle = i % 2 ? alpha("#ffffff", 0.07) : alpha("#000000", 0.06);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-90, -H * 1.3);
    ctx.lineTo(90, -H * 1.3);
    ctx.fill();
  }
  ctx.restore();
  // halftone dots, bigger towards the corners
  ctx.fillStyle = alpha("#000000", 0.18);
  for (let y = 0; y < H; y += 26)
    for (let x = (y / 26) % 2 ? 13 : 0; x < W; x += 26) {
      const d = Math.hypot(x - W / 2, y - H * 0.45) / Math.hypot(W / 2, H * 0.55);
      const r = Math.max(0, (d - 0.35) * 14);
      if (r > 0.5) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
}

/** `band` = y (px) the coloured top band must cover */
function white(ctx: CanvasRenderingContext2D, W: number, H: number, a: string, band?: number) {
  const b0 = band ? Math.max(H * 0.16, band - H * 0.04) : H * 0.22;
  ctx.fillStyle = "#f7f7f4";
  ctx.fillRect(0, 0, W, H);
  const c = luminance(a) > 0.7 ? darken(a, 0.4) : a;
  // curved top band
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, b0);
  ctx.quadraticCurveTo(W / 2, b0 + H * 0.12, 0, b0);
  ctx.fill();
  ctx.fillStyle = alpha(c, 0.12);
  ctx.beginPath();
  ctx.moveTo(0, b0 + H * 0.02);
  ctx.quadraticCurveTo(W / 2, b0 + H * 0.16, W, b0 + H * 0.02);
  ctx.lineTo(W, b0 + H * 0.05);
  ctx.quadraticCurveTo(W / 2, b0 + H * 0.19, 0, b0 + H * 0.05);
  ctx.fill();
  // bottom stripe
  ctx.fillStyle = c;
  ctx.fillRect(0, H - 16, W, 16);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, H - 22, W, 6);
}

function stars(ctx: CanvasRenderingContext2D, W: number, H: number, seed: number) {
  const g = ctx.createRadialGradient(W / 2, H * 0.3, 40, W / 2, H * 0.5, H);
  g.addColorStop(0, "#2a3c9a");
  g.addColorStop(0.5, "#101a5c");
  g.addColorStop(1, "#060b2e");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const r = rng(seed + 3);
  for (let i = 0; i < 160; i++) {
    const x = r() * W, y = r() * H, s = r() * 2.2;
    ctx.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`;
    ctx.fillRect(x, y, s, s);
  }
  // gold arcs
  ctx.save();
  ctx.strokeStyle = alpha(GOLD, 0.55);
  ctx.lineWidth = 3;
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.arc(W / 2, H * 1.15, W * (0.75 + k * 0.12), Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }
  ctx.restore();
  sparkles(ctx, W, H, GOLD, seed, 30);
}

function split(ctx: CanvasRenderingContext2D, W: number, H: number, a: string, b: string) {
  const ca = luminance(a) > 0.6 ? darken(a, 0.3) : a;
  const cb = b === a ? darken(a, 0.5) : luminance(b) > 0.6 ? darken(b, 0.3) : b;
  ctx.fillStyle = ca;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = cb;
  ctx.beginPath();
  ctx.moveTo(W * 0.65, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, H);
  ctx.lineTo(W * 0.25, H);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.85)";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(W * 0.65, 0);
  ctx.lineTo(W * 0.25, H);
  ctx.stroke();
  vignette(ctx, W, H, 0.45);
}

function rays(ctx: CanvasRenderingContext2D, W: number, H: number, a: string) {
  const base = luminance(a) > 0.4 ? darken(a, 0.6) : a;
  const g = ctx.createRadialGradient(W / 2, H * 0.35, 50, W / 2, H * 0.5, H * 0.9);
  g.addColorStop(0, lighten(base, 0.15));
  g.addColorStop(0.6, darken(base, 0.4));
  g.addColorStop(1, darken(base, 0.75));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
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
}

/** Is this background light (dark text needed)? */
export const lightBg = (bg: Bg) => bg === "white";

// ── frame shapes ────────────────────────────────────────────────────────────
export type Shape = "circle" | "hex" | "shield" | "rounded" | "skew" | "square";

export function shapePath(shape: Shape, x: number, y: number, w: number, h: number): Path2D {
  const p = new Path2D();
  if (shape === "circle") p.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  else if (shape === "hex") {
    const cx = x + w / 2, cy = y + h / 2, r = Math.min(w, h) / 2;
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 6 + (i * Math.PI) / 3;
      const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
      if (i) p.lineTo(px, py);
      else p.moveTo(px, py);
    }
    p.closePath();
  } else if (shape === "shield") {
    p.moveTo(x, y + h * 0.08);
    p.quadraticCurveTo(x + w / 2, y - h * 0.04, x + w, y + h * 0.08);
    p.lineTo(x + w, y + h * 0.55);
    p.quadraticCurveTo(x + w, y + h * 0.85, x + w / 2, y + h);
    p.quadraticCurveTo(x, y + h * 0.85, x, y + h * 0.55);
    p.closePath();
  } else if (shape === "skew") {
    const k = w * 0.14;
    p.moveTo(x + k, y);
    p.lineTo(x + w, y);
    p.lineTo(x + w - k, y + h);
    p.lineTo(x, y + h);
    p.closePath();
  } else if (shape === "rounded") p.roundRect(x, y, w, h, Math.min(w, h) * 0.14);
  else p.rect(x, y, w, h);
  return p;
}

/** Picture clipped to a shape (cover-fit, faces kept near the top). */
export function shapedPic(ctx: CanvasRenderingContext2D, img: Pic, shape: Shape, x: number, y: number, w: number, h: number, isCut: boolean, backdrop: string | null) {
  ctx.save();
  ctx.clip(shapePath(shape, x, y, w, h));
  if (backdrop) {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, lighten(backdrop, 0.55));
    g.addColorStop(1, backdrop);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  }
  if (!isCut) {
    // profile picture exactly as set: whole photo
    dp(ctx, img, x, y, w, h);
    ctx.restore();
    return;
  }
  const s = Math.max(w / img.width, h / img.height);
  const dw = img.width * s, dh = img.height * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh), dw, dh);
  ctx.restore();
}

// ── cricket artwork ────────────────────────────────────────────────────────
export function art(ctx: CanvasRenderingContext2D, kind: Art, cx: number, top: number, h: number) {
  if (kind === "trophy") return trophy(ctx, cx, top, h);
  if (kind === "ball") return ball(ctx, cx, top + h * 0.5, h * 0.42, -0.5);
  if (kind === "stumps") return stumps(ctx, cx, top, h);
  return bats(ctx, cx, top, h);
}

export function ball(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, tilt = 0) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.55)";
  ctx.shadowBlur = r * 0.35;
  ctx.shadowOffsetY = r * 0.12;
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
  g.addColorStop(0, "#ff6b6b");
  g.addColorStop(0.45, "#c0142c");
  g.addColorStop(1, "#4a0610");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // seam
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.strokeStyle = "rgba(255,245,230,.92)";
  ctx.lineWidth = r * 0.05;
  for (const off of [-0.09, 0.09]) {
    ctx.beginPath();
    ctx.ellipse(r * 0.15 + off * r, 0, r * 0.22, r * 1.05, 0, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
  }
  ctx.lineWidth = r * 0.025;
  for (let i = -8; i <= 8; i++) {
    const yy = (i / 9) * r * 0.95;
    const xx = r * 0.15 + Math.sqrt(Math.max(0, 1 - (yy / (r * 1.05)) ** 2)) * r * 0.22;
    ctx.beginPath();
    ctx.moveTo(xx - r * 0.16, yy - r * 0.03);
    ctx.lineTo(xx - r * 0.04, yy + r * 0.03);
    ctx.stroke();
  }
  ctx.restore();
  // shine
  ctx.save();
  ctx.globalAlpha = 0.55;
  const s = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.45, 0, cx - r * 0.4, cy - r * 0.45, r * 0.45);
  s.addColorStop(0, "#ffffff");
  s.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = s;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function bat(ctx: CanvasRenderingContext2D, len: number) {
  // drawn pointing up from (0,0)
  const w = len * 0.115;
  const blade = len * 0.68;
  const wood = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  wood.addColorStop(0, "#b8834a");
  wood.addColorStop(0.35, "#f1cf95");
  wood.addColorStop(0.6, "#e2b676");
  wood.addColorStop(1, "#8f5f2c");
  ctx.fillStyle = wood;
  ctx.beginPath();
  ctx.moveTo(-w / 2, 0);
  ctx.lineTo(-w / 2, -blade + w * 0.3);
  ctx.quadraticCurveTo(-w / 2, -blade, -w * 0.2, -blade - w * 0.15);
  ctx.lineTo(w * 0.2, -blade - w * 0.15);
  ctx.quadraticCurveTo(w / 2, -blade, w / 2, -blade + w * 0.3);
  ctx.lineTo(w / 2, -w * 0.25);
  ctx.quadraticCurveTo(w / 2, 0, 0, 0);
  ctx.closePath();
  ctx.fill();
  // grain
  ctx.strokeStyle = "rgba(120,70,20,.25)";
  ctx.lineWidth = 1.5;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * w * 0.15, -w * 0.3);
    ctx.lineTo(i * w * 0.15, -blade + w * 0.2);
    ctx.stroke();
  }
  // sticker
  ctx.fillStyle = "#0E1E33";
  ctx.fillRect(-w * 0.36, -blade * 0.55, w * 0.72, blade * 0.22);
  ctx.fillStyle = GOLD;
  ctx.fillRect(-w * 0.36, -blade * 0.55, w * 0.72, blade * 0.03);
  // handle with grip
  const hl = len * 0.32;
  ctx.fillStyle = "#1b1b1b";
  ctx.beginPath();
  ctx.roundRect(-w * 0.16, -blade - w * 0.15 - hl, w * 0.32, hl, w * 0.1);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.18)";
  ctx.lineWidth = 2;
  for (let k = 1; k < 9; k++) {
    const y = -blade - w * 0.15 - (hl * k) / 9;
    ctx.beginPath();
    ctx.moveTo(-w * 0.16, y);
    ctx.lineTo(w * 0.16, y - 6);
    ctx.stroke();
  }
}

export function bats(ctx: CanvasRenderingContext2D, cx: number, top: number, h: number) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.5)";
  ctx.shadowBlur = h * 0.06;
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(cx + dir * h * 0.28, top + h * 0.95);
    ctx.rotate(dir * -0.42);
    bat(ctx, h * 0.98);
    ctx.restore();
  }
  ctx.restore();
  ball(ctx, cx, top + h * 0.74, h * 0.13, 0.6);
}

export function stumps(ctx: CanvasRenderingContext2D, cx: number, top: number, h: number) {
  const sw = h * 0.07, gap = h * 0.13;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.5)";
  ctx.shadowBlur = h * 0.05;
  for (let i = -1; i <= 1; i++) {
    const x = cx + i * gap;
    const g = ctx.createLinearGradient(x - sw / 2, 0, x + sw / 2, 0);
    g.addColorStop(0, "#d8d0bf");
    g.addColorStop(0.4, "#ffffff");
    g.addColorStop(1, "#a9a08c");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x - sw / 2, top + h * 0.12, sw, h * 0.86, sw * 0.4);
    ctx.fill();
    ctx.fillStyle = "#0E1E33";
    ctx.fillRect(x - sw / 2, top + h * 0.3, sw, h * 0.05);
  }
  // bails flying off
  ctx.fillStyle = GOLD;
  ctx.save();
  ctx.translate(cx - gap * 0.6, top + h * 0.06);
  ctx.rotate(-0.5);
  ctx.beginPath();
  ctx.roundRect(-gap * 0.5, -sw * 0.25, gap, sw * 0.5, sw * 0.25);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(cx + gap * 0.7, top + h * 0.02);
  ctx.rotate(0.7);
  ctx.beginPath();
  ctx.roundRect(-gap * 0.5, -sw * 0.25, gap, sw * 0.5, sw * 0.25);
  ctx.fill();
  ctx.restore();
  ctx.restore();
  ball(ctx, cx + gap * 1.9, top + h * 0.62, h * 0.11, 0.4);
  // impact burst
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const b = ctx.createRadialGradient(cx, top + h * 0.15, 0, cx, top + h * 0.15, h * 0.5);
  b.addColorStop(0, "rgba(255,240,200,.6)");
  b.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = b;
  ctx.fillRect(cx - h * 0.5, top - h * 0.35, h, h);
  ctx.restore();
}
