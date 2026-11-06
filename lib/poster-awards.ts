/** Player of the Match / Player of the Tournament posters. */
import { COND, BODY, GOLD, alpha, badge, darken, fit, hero, lighten, metalText, spaced, vignette, type Pic } from "@/lib/poster-bg";
import { art, paintBg, type Bg } from "@/lib/poster-themes";

export type AwardSize = "post" | "square" | "story";
export const AWARD_SIZES: Record<AwardSize, [number, number]> = { post: [1080, 1350], square: [1080, 1080], story: [1080, 1920] };

export type AwardTpl = "a-gold" | "a-stadium" | "a-team" | "a-neon" | "a-carbon" | "a-rays" | "a-stars" | "a-white";
export const AWARD_TEMPLATES: { id: AwardTpl; name: string; bg: Bg; accent: string; layout: "center" | "side" }[] = [
  { id: "a-gold", name: "Gold night", bg: "stadium-warm", accent: GOLD, layout: "center" },
  { id: "a-stadium", name: "Floodlights", bg: "stadium-blue", accent: "#7fd3ff", layout: "center" },
  { id: "a-team", name: "Team colours", bg: "stadium-team", accent: GOLD, layout: "side" },
  { id: "a-neon", name: "Neon", bg: "neon", accent: "#ff2bd6", layout: "center" },
  { id: "a-carbon", name: "Carbon", bg: "carbon", accent: GOLD, layout: "side" },
  { id: "a-rays", name: "Sunburst", bg: "rays", accent: "#ffffff", layout: "center" },
  { id: "a-stars", name: "Starry", bg: "stars", accent: "#c9b6ff", layout: "side" },
  { id: "a-white", name: "Clean white", bg: "white", accent: "#0b6b4e", layout: "side" },
];

export interface AwardPoster {
  /** "PLAYER OF THE" */
  kicker: string;
  /** "MATCH" */
  headline: string;
  name: string;
  team: string;
  teamShort: string;
  color: string;
  teamLogo: Pic | null;
  photo: Pic | null;
  isCut: boolean;
  /** up to 4 [label, value] */
  stats: [string, string][];
  /** e.g. "LAH vs KHI · Final" */
  event: string;
  /** e.g. "Lahore won by 6 wickets" */
  note: string;
  glyph: Pic | null;
}

export function drawAward(ctx: CanvasRenderingContext2D, d: AwardPoster, tplId: AwardTpl, size: AwardSize) {
  const [W, H] = AWARD_SIZES[size];
  const t = AWARD_TEMPLATES.find((x) => x.id === tplId) ?? AWARD_TEMPLATES[0];
  const light = t.bg === "white";
  const ink = light ? "#0d1b16" : "#ffffff";
  const soft = light ? "rgba(13,27,22,.62)" : "rgba(255,255,255,.78)";
  const accent = t.id === "a-team" ? (d.color || GOLD) : t.accent;
  ctx.clearRect(0, 0, W, H);
  paintBg(ctx, W, H, t.bg, d.color || "#0b6b4e", d.color || "#0b6b4e", 11, light ? H * 0.12 : undefined);
  if (!light) vignette(ctx, W, H, 0.55);

  const pad = 64;
  const tall = size === "story";
  // ── header
  let y = tall ? 150 : 96;
  ctx.save();
  ctx.textAlign = t.layout === "center" ? "center" : "left";
  const hx = t.layout === "center" ? W / 2 : pad;
  ctx.fillStyle = light ? accent : soft;
  ctx.font = `700 26px ${BODY}`;
  spaced(ctx, 3);
  ctx.fillText(d.event.toUpperCase(), hx, y);
  spaced(ctx, 6);
  y += 62;
  ctx.font = `800 44px ${COND}`;
  ctx.fillStyle = light ? ink : accent;
  ctx.fillText(d.kicker, hx, y);
  spaced(ctx, 0);
  y += size === "square" ? 104 : 128;
  const hs = fit(ctx, d.headline, W - pad * 2, size === "square" ? 120 : 150);
  if (light) {
    ctx.font = `800 ${hs}px ${COND}`;
    ctx.fillStyle = ink;
    ctx.fillText(d.headline, hx, y);
  } else metalText(ctx, d.headline, hx, y, hs, { align: ctx.textAlign, glow: alpha(accent, 0.8), tint: t.id === "a-gold" ? "#ffe9a8" : undefined });
  ctx.restore();

  // ── hero zone
  // name plate height from what it holds (name, team, chip row, result line, footer)
  const side0 = t.layout === "side";
  const chipH = tall ? 150 : 124;
  const footH = 70 + 100 + 46 + (!side0 && d.stats.length ? 22 + chipH : 0) + (d.note ? 60 : 0) + 70;
  const heroTop = y + 20;
  const heroBot = H - footH + 110;
  const heroH = heroBot - heroTop;
  const side = t.layout === "side";
  const hx0 = side ? W * 0.34 : W * 0.1;
  const hw = side ? W * 0.66 : W * 0.8;
  // glow disc behind
  ctx.save();
  const gcx = hx0 + hw / 2, gcy = heroTop + heroH * 0.55;
  const rg = ctx.createRadialGradient(gcx, gcy, 10, gcx, gcy, hw * 0.6);
  rg.addColorStop(0, alpha(accent, light ? 0.25 : 0.45));
  rg.addColorStop(1, alpha(accent, 0));
  ctx.fillStyle = rg;
  ctx.fillRect(0, heroTop - 60, W, heroH + 120);
  ctx.restore();
  if (d.photo) hero(ctx, d.photo, hx0, heroTop, hw, heroH, alpha(accent, 0.9), d.isCut);
  else art(ctx, "trophy", gcx, heroTop + heroH * 0.12, Math.min(heroH * 0.8, hw * 0.75));

  if (side) {
    // big stat column on the left
    ctx.save();
    let sy = heroTop + 40;
    for (const [label, value] of d.stats.slice(0, 4)) {
      ctx.textAlign = "left";
      ctx.fillStyle = light ? ink : "#fff";
      ctx.font = `800 ${tall ? 96 : 84}px ${COND}`;
      ctx.fillText(value, pad, sy + (tall ? 84 : 72));
      ctx.fillStyle = t.id === "a-team" ? GOLD : accent;
      ctx.font = `800 24px ${BODY}`;
      spaced(ctx, 3);
      ctx.fillText(label.toUpperCase(), pad + 4, sy + (tall ? 118 : 104));
      spaced(ctx, 0);
      sy += tall ? 170 : Math.min(150, (heroH - 40) / Math.max(1, Math.min(4, d.stats.length)));
    }
    ctx.restore();
  }

  // ── name plate
  const plateY = H - footH;
  ctx.save();
  const pg = ctx.createLinearGradient(0, plateY - 40, 0, H);
  pg.addColorStop(0, light ? "rgba(255,255,255,0)" : "rgba(0,0,0,0)");
  pg.addColorStop(0.35, light ? "rgba(255,255,255,.92)" : "rgba(0,0,0,.72)");
  pg.addColorStop(1, light ? "rgba(255,255,255,.98)" : "rgba(0,0,0,.9)");
  ctx.fillStyle = pg;
  ctx.fillRect(0, plateY - 40, W, H - plateY + 40);
  // accent bar
  ctx.fillStyle = accent;
  ctx.fillRect(pad, plateY + 30, 120, 8);
  const br = 46;
  badge(ctx, d.teamLogo, d.teamShort || d.team.slice(0, 3), d.color || "#0b6b4e", W - pad - br, plateY + 70, br);
  ctx.textAlign = "left";
  ctx.fillStyle = ink;
  const ns = fit(ctx, d.name.toUpperCase(), W - pad * 2 - br * 2 - 30, 110);
  ctx.fillText(d.name.toUpperCase(), pad, plateY + 64 + ns * 0.82);
  let ny = plateY + 64 + ns * 0.82 + 46;
  ctx.fillStyle = soft;
  ctx.font = `700 30px ${BODY}`;
  ctx.fillText(d.team, pad, ny);
  ny += 30;

  if (!side && d.stats.length) {
    // stat chips row
    const n = Math.min(4, d.stats.length);
    const gap = 16;
    const cw = (W - pad * 2 - gap * (n - 1)) / n;
    const ch = chipH;
    const cy = ny + 22;
    d.stats.slice(0, n).forEach(([label, value], i) => {
      const cx = pad + i * (cw + gap);
      ctx.beginPath();
      ctx.roundRect(cx, cy, cw, ch, 22);
      ctx.fillStyle = light ? alpha(accent, 0.1) : "rgba(255,255,255,.09)";
      ctx.fill();
      ctx.strokeStyle = alpha(accent, light ? 0.5 : 0.55);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.fillStyle = light ? ink : "#fff";
      const vs = fit(ctx, value, cw - 20, tall ? 76 : 64);
      ctx.fillText(value, cx + cw / 2, cy + ch * 0.38 + vs * 0.36);
      ctx.fillStyle = light ? darken(accent, 0.1) : accent;
      ctx.font = `800 20px ${BODY}`;
      spaced(ctx, 2);
      ctx.fillText(label.toUpperCase(), cx + cw / 2, cy + ch - 20);
      spaced(ctx, 0);
    });
    ny = cy + ch;
  }
  if (d.note) {
    ctx.textAlign = "left";
    ctx.fillStyle = light ? darken(accent, 0.2) : lighten(accent, 0.3);
    ctx.font = `700 28px ${BODY}`;
    const s = fit(ctx, d.note, W - pad * 2, 28, BODY, 700);
    ctx.font = `700 ${s}px ${BODY}`;
    ctx.fillText(d.note, pad, ny + 50);
  }
  ctx.restore();

  // footer brand
  ctx.save();
  ctx.fillStyle = light ? "rgba(13,27,22,.55)" : "rgba(255,255,255,.7)";
  ctx.font = `800 20px ${COND}`;
  spaced(ctx, 3);
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  const tx = "MADE WITH INNINGS";
  ctx.fillText(tx, W - 34, H - 30);
  if (d.glyph) {
    const gh = 26, gw = (gh * d.glyph.width) / d.glyph.height;
    ctx.drawImage(d.glyph, W - 34 - ctx.measureText(tx).width - gw - 10, H - 30 - gh / 2, gw, gh);
  }
  ctx.restore();
}
