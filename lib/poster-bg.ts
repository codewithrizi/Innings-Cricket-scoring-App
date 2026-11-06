/** Painted backgrounds and ornaments shared by the poster templates (no stock photos). */

export const COND = '"Barlow Condensed", "Arial Narrow", sans-serif';
export const BODY = '"Manrope Variable", "Manrope", system-ui, sans-serif';
export const GOLD = "#F2C94C";

export type Pic = HTMLImageElement | HTMLCanvasElement;

export function rgb(hex: string): [number, number, number] {
  const h = /^#?([0-9a-f]{6})$/i.exec(hex)?.[1] ?? "0b5b3f";
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
export function mix(hex: string, to: [number, number, number], t: number): string {
  const [r, g, b] = rgb(hex);
  return `rgb(${Math.round(r + (to[0] - r) * t)},${Math.round(g + (to[1] - g) * t)},${Math.round(b + (to[2] - b) * t)})`;
}
export const darken = (h: string, t: number) => mix(h, [0, 0, 0], t);
export const lighten = (h: string, t: number) => mix(h, [255, 255, 255], t);
export function alpha(hex: string, a: number) {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
export function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

export function cover(ctx: CanvasRenderingContext2D, img: Pic, x: number, y: number, w: number, h: number, anchorY = 0.25) {
  const s = Math.max(w / img.width, h / img.height);
  const dw = img.width * s, dh = img.height * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) * anchorY, dw, dh);
}

/**
 * A player's profile picture exactly as they set it (nothing cut off): the whole photo fits the box,
 * and any space left over is filled with a soft blurred copy of the same photo.
 */
export function dp(ctx: CanvasRenderingContext2D, img: Pic, x: number, y: number, w: number, h: number) {
  const ar = img.width / img.height, br = w / h;
  if (Math.abs(ar - br) / br < 0.08) return cover(ctx, img, x, y, w, h, 0.4);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  try {
    ctx.filter = "blur(18px) brightness(.75)";
  } catch {
    /* old webview */
  }
  cover(ctx, img, x - 20, y - 20, w + 40, h + 40, 0.5);
  ctx.filter = "none";
  const s = Math.min(w / img.width, h / img.height);
  const dw = img.width * s, dh = img.height * s;
  // portrait boxes keep the face near the top
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) * (br < ar ? 0.2 : 0.5), dw, dh);
  ctx.restore();
}

/**
 * A background-removed profile picture framed exactly like the profile picture (nothing cut off or zoomed):
 * the whole square fits the box, standing on its bottom edge.
 */
export function cutDp(ctx: CanvasRenderingContext2D, img: Pic, x: number, y: number, w: number, h: number) {
  const s = Math.min(w / img.width, h / img.height);
  const dw = img.width * s, dh = img.height * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + h - dh, dw, dh);
}

export function fit(ctx: CanvasRenderingContext2D, text: string, maxW: number, size: number, family = COND, weight: number | string = 800) {
  let s = size;
  do {
    ctx.font = `${weight} ${s}px ${family}`;
    if (ctx.measureText(text).width <= maxW) break;
    s -= 1;
  } while (s > 9);
  return s;
}

export function spaced(ctx: CanvasRenderingContext2D, px: number) {
  try {
    (ctx as unknown as { letterSpacing: string }).letterSpacing = `${px}px`;
  } catch {
    /* older webview */
  }
}

/** Night stadium: sky, floodlight towers with glare, crowd stands, outfield and pitch. */
export function stadium(ctx: CanvasRenderingContext2D, W: number, H: number, o: { sky: string; glow: string; seed?: number; horizon?: number; lights?: number; lightning?: boolean }) {
  const r = rng(o.seed ?? 7);
  const hz = H * (o.horizon ?? 0.55);
  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, hz);
  sky.addColorStop(0, darken(o.sky, 0.75));
  sky.addColorStop(0.6, darken(o.sky, 0.35));
  sky.addColorStop(1, lighten(o.sky, 0.1));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // clouds
  for (let i = 0; i < 14; i++) {
    const x = r() * W, y = r() * hz * 0.8, rad = 120 + r() * 260;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, alpha(lighten(o.sky, 0.4), 0.18));
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  if (o.lightning) {
    ctx.save();
    ctx.strokeStyle = alpha(lighten(o.glow, 0.6), 0.75);
    ctx.shadowColor = o.glow;
    ctx.shadowBlur = 24;
    for (let k = 0; k < 2; k++) {
      ctx.lineWidth = 3 - k;
      let x = W * (k ? 0.82 : 0.12), y = 0;
      ctx.beginPath();
      ctx.moveTo(x, y);
      while (y < hz * 0.75) {
        x += (r() - 0.5) * 90;
        y += 30 + r() * 50;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  // stands (curved bowl)
  const top = hz - H * 0.12;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, top + 40);
  ctx.quadraticCurveTo(W / 2, top - 60, W, top + 40);
  ctx.lineTo(W, hz + 30);
  ctx.quadraticCurveTo(W / 2, hz - 20, 0, hz + 30);
  ctx.closePath();
  const st = ctx.createLinearGradient(0, top, 0, hz);
  st.addColorStop(0, darken(o.sky, 0.7));
  st.addColorStop(1, darken(o.sky, 0.45));
  ctx.fillStyle = st;
  ctx.fill();
  ctx.clip();
  // crowd specks
  const cols = ["#ffffff", lighten(o.glow, 0.3), "#ffd27a", "#ff8aa0", "#9fd3ff"];
  for (let i = 0; i < 2600; i++) {
    const x = r() * W, y = top - 40 + r() * (hz - top + 80);
    ctx.fillStyle = alpha(cols[i % cols.length].startsWith("#") ? cols[i % cols.length] : "#ffffff", 0.08 + r() * 0.3);
    ctx.fillRect(x, y, 2 + r() * 2, 2 + r() * 2);
  }
  ctx.restore();
  // roof edge
  ctx.strokeStyle = alpha(lighten(o.glow, 0.5), 0.35);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, top + 40);
  ctx.quadraticCurveTo(W / 2, top - 60, W, top + 40);
  ctx.stroke();
  // outfield
  const of = ctx.createLinearGradient(0, hz, 0, H);
  of.addColorStop(0, "#1f5e2c");
  of.addColorStop(1, "#08200e");
  ctx.fillStyle = of;
  ctx.beginPath();
  ctx.moveTo(0, hz + 30);
  ctx.quadraticCurveTo(W / 2, hz - 20, W, hz + 30);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  // mowing stripes
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 ? "rgba(255,255,255,.03)" : "rgba(0,0,0,.05)";
    ctx.beginPath();
    const a = (i / 10) * W * 2 - W / 2, b = ((i + 1) / 10) * W * 2 - W / 2;
    ctx.moveTo(W / 2 + (a - W / 2) * 0.15, hz);
    ctx.lineTo(W / 2 + (b - W / 2) * 0.15, hz);
    ctx.lineTo(b, H);
    ctx.lineTo(a, H);
    ctx.fill();
  }
  ctx.restore();
  // pitch
  ctx.fillStyle = "rgba(205,180,120,.55)";
  ctx.beginPath();
  ctx.moveTo(W / 2 - 22, hz + 20);
  ctx.lineTo(W / 2 + 22, hz + 20);
  ctx.lineTo(W / 2 + 130, H);
  ctx.lineTo(W / 2 - 130, H);
  ctx.fill();
  // floodlights with glare
  const n = o.lights ?? 4;
  for (let i = 0; i < n; i++) {
    const x = W * (n === 2 ? (i ? 0.85 : 0.15) : 0.08 + (i / (n - 1)) * 0.84);
    const y = top - 30 - (i === 0 || i === n - 1 ? 0 : 50);
    light(ctx, x, y, o.glow, 1 + (i % 2) * 0.2);
  }
  // horizon haze
  const hzg = ctx.createRadialGradient(W / 2, hz, 0, W / 2, hz, W * 0.7);
  hzg.addColorStop(0, alpha(lighten(o.glow, 0.5), 0.35));
  hzg.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = hzg;
  ctx.fillRect(0, 0, W, H);
  sparkles(ctx, W, H, o.glow, o.seed ?? 7, 70);
  vignette(ctx, W, H, 0.65);
}

export function light(ctx: CanvasRenderingContext2D, x: number, y: number, glow: string, k = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, 360 * k);
  g.addColorStop(0, "rgba(255,255,255,.95)");
  g.addColorStop(0.08, alpha(lighten(glow, 0.6), 0.7));
  g.addColorStop(0.35, alpha(glow, 0.2));
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(x - 360 * k, y - 360 * k, 720 * k, 720 * k);
  // lamp grid
  ctx.fillStyle = "#fff";
  for (let a = 0; a < 3; a++) for (let b = 0; b < 5; b++) ctx.fillRect(x - 30 + b * 13, y - 14 + a * 10, 9, 7);
  // rays
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2 + 0.3;
    const len = 260 * k + (i % 3) * 80;
    const rg = ctx.createLinearGradient(x, y, x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    rg.addColorStop(0, "rgba(255,255,255,.35)");
    rg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.strokeStyle = rg;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  ctx.restore();
}

export function sparkles(ctx: CanvasRenderingContext2D, W: number, H: number, glow: string, seed: number, n: number) {
  const r = rng(seed + 99);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = r() * H, s = 1 + r() * 3.5;
    const g = ctx.createRadialGradient(x, y, 0, x, y, s * 4);
    g.addColorStop(0, alpha(lighten(glow, 0.7), 0.9));
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - s * 4, y - s * 4, s * 8, s * 8);
  }
  ctx.restore();
}

export function vignette(ctx: CanvasRenderingContext2D, W: number, H: number, k: number) {
  const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, `rgba(0,0,0,${k})`);
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

/** Gold trophy drawn with paths (used when there is no hero photo). */
export function trophy(ctx: CanvasRenderingContext2D, cx: number, top: number, h: number) {
  const w = h * 0.62;
  const g = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
  g.addColorStop(0, "#8a6212");
  g.addColorStop(0.35, "#ffe08a");
  g.addColorStop(0.55, "#f2c94c");
  g.addColorStop(1, "#7a5310");
  ctx.save();
  ctx.shadowColor = "rgba(242,201,76,.6)";
  ctx.shadowBlur = h * 0.15;
  ctx.fillStyle = g;
  // cup
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.42, top);
  ctx.lineTo(cx + w * 0.42, top);
  ctx.bezierCurveTo(cx + w * 0.42, top + h * 0.42, cx + w * 0.2, top + h * 0.55, cx + w * 0.07, top + h * 0.6);
  ctx.lineTo(cx + w * 0.07, top + h * 0.74);
  ctx.lineTo(cx - w * 0.07, top + h * 0.74);
  ctx.lineTo(cx - w * 0.07, top + h * 0.6);
  ctx.bezierCurveTo(cx - w * 0.2, top + h * 0.55, cx - w * 0.42, top + h * 0.42, cx - w * 0.42, top);
  ctx.fill();
  // handles
  ctx.lineWidth = h * 0.045;
  ctx.strokeStyle = g;
  ctx.beginPath();
  ctx.arc(cx - w * 0.42, top + h * 0.16, h * 0.12, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + w * 0.42, top + h * 0.16, h * 0.12, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.stroke();
  // base
  ctx.fillRect(cx - w * 0.22, top + h * 0.74, w * 0.44, h * 0.07);
  ctx.fillStyle = "#2a1d08";
  ctx.fillRect(cx - w * 0.3, top + h * 0.81, w * 0.6, h * 0.17);
  ctx.fillStyle = g;
  ctx.fillRect(cx - w * 0.3, top + h * 0.81, w * 0.6, h * 0.025);
  ctx.fillRect(cx - w * 0.3, top + h * 0.955, w * 0.6, h * 0.025);
  ctx.restore();
  // shine
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.ellipse(cx - w * 0.18, top + h * 0.18, w * 0.05, h * 0.12, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Metallic headline text (white → silver with a glow). */
export function metalText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, opts: { family?: string; glow?: string; align?: CanvasTextAlign; tint?: string } = {}) {
  ctx.save();
  ctx.font = `800 ${size}px ${opts.family ?? COND}`;
  ctx.textAlign = opts.align ?? "center";
  ctx.textBaseline = "alphabetic";
  const g = ctx.createLinearGradient(0, y - size, 0, y);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.55, opts.tint ?? "#e9eef2");
  g.addColorStop(0.56, opts.tint ? darken(opts.tint, 0.15) : "#b8c2cc");
  g.addColorStop(1, "#ffffff");
  if (opts.glow) {
    ctx.shadowColor = opts.glow;
    ctx.shadowBlur = size * 0.25;
  }
  ctx.fillStyle = g;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** Team badge: logo in a circle, or the short name on the team colour. */
export function badge(ctx: CanvasRenderingContext2D, logo: Pic | null, short: string, color: string, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.5)";
  ctx.shadowBlur = r * 0.3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
  ctx.clip();
  if (logo) cover(ctx, logo, cx - r, cy - r, r * 2, r * 2, 0.5);
  else {
    const g = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
    g.addColorStop(0, lighten(color, 0.15));
    g.addColorStop(1, darken(color, 0.35));
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = luminance(color) > 0.6 ? "#111" : "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    fit(ctx, short.toUpperCase(), r * 1.4, r * 0.8);
    ctx.fillText(short.toUpperCase(), cx, cy + r * 0.05);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = r * 0.06;
  ctx.stroke();
}

/** Big cut-out (or photo) of a player with rim light, anchored to the bottom of the box. */
export function hero(ctx: CanvasRenderingContext2D, img: Pic, x: number, y: number, w: number, h: number, glow: string, isCut: boolean) {
  ctx.save();
  if (isCut) {
    const s = Math.min(w / img.width, h / img.height);
    const dw = img.width * s, dh = img.height * s;
    ctx.shadowColor = glow;
    ctx.shadowBlur = 50;
    ctx.drawImage(img, x + (w - dw) / 2, y + h - dh, dw, dh);
    ctx.shadowBlur = 0;
    ctx.drawImage(img, x + (w - dw) / 2, y + h - dh, dw, dh);
  } else {
    // framed photo when the background can't be removed
    const fw = w * 0.7, fh = h * 0.8, fx = x + (w - fw) / 2, fy = y + h - fh;
    ctx.shadowColor = glow;
    ctx.shadowBlur = 50;
    ctx.beginPath();
    ctx.roundRect(fx, fy, fw, fh, 30);
    ctx.fillStyle = "#000";
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.clip();
    cover(ctx, img, fx, fy, fw, fh, 0.3);
    const fade = ctx.createLinearGradient(0, fy + fh * 0.6, 0, fy + fh);
    fade.addColorStop(0, "rgba(0,0,0,0)");
    fade.addColorStop(1, "rgba(0,0,0,.75)");
    ctx.fillStyle = fade;
    ctx.fillRect(fx, fy, fw, fh);
  }
  ctx.restore();
}
