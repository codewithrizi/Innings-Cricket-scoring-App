/** Certificate artwork (landscape, A4 proportions) for winners, runners-up and best players. */
import { BODY, COND, GOLD, type Pic } from "@/lib/poster-bg";

export type CertTpl = "gold" | "green" | "navy";
export const CERT_TEMPLATES: { id: CertTpl; name: string }[] = [
  { id: "gold", name: "Classic gold" },
  { id: "green", name: "Pitch green" },
  { id: "navy", name: "Night blue" },
];
export const CERT_W = 1754;
export const CERT_H = 1240;

export interface CertData {
  heading: string; // "CERTIFICATE OF ACHIEVEMENT"
  award: string; // "WINNERS" / "PLAYER OF THE TOURNAMENT"
  name: string; // recipient
  line: string; // "for winning the Ramadan Cup 2026" / stats
  event: string;
  date: string;
  signName: string; // organiser
  signRole: string; // "Organiser"
  logo: Pic | null;
  glyph: Pic | null;
}

function serifFit(ctx: CanvasRenderingContext2D, text: string, maxW: number, size: number, font: string) {
  let s = size;
  do {
    ctx.font = font.replace("{s}", String(s));
    if (ctx.measureText(text).width <= maxW) break;
    s -= 2;
  } while (s > 12);
}

export function drawCertificate(ctx: CanvasRenderingContext2D, d: CertData, tpl: CertTpl) {
  const W = CERT_W, H = CERT_H;
  const pal =
    tpl === "gold"
      ? { bg: "#fffaf0", ink: "#2a1e05", accent: "#b8860b", soft: "#7a6431", band: "#f3e3b5" }
      : tpl === "green"
        ? { bg: "#f4fbf7", ink: "#0d2a1f", accent: "#0b6b4e", soft: "#4f6b60", band: "#d5efe3" }
        : { bg: "#0d1b2e", ink: "#ffffff", accent: GOLD, soft: "#b9c6d6", band: "#162a45" };
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, W, H);
  // corner flourishes
  ctx.fillStyle = pal.band;
  for (const [x, y, sx, sy] of [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]] as const) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + sx * 230, y);
    ctx.lineTo(x, y + sy * 230);
    ctx.closePath();
    ctx.fill();
  }
  // double border
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(50, 50, W - 100, H - 100);
  ctx.lineWidth = 3;
  ctx.strokeRect(78, 78, W - 156, H - 156);

  ctx.textAlign = "center";
  const cx = W / 2;
  let y = d.logo ? 170 : 250;
  if (d.logo) {
    const s = 130;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, y + s / 2 - 20, s / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(d.logo, cx - s / 2, y - 20, s, s);
    ctx.restore();
    y += s + 10;
  }
  ctx.fillStyle = pal.accent;
  ctx.font = `800 34px ${BODY}`;
  try {
    (ctx as unknown as { letterSpacing: string }).letterSpacing = "10px";
  } catch {}
  ctx.fillText(d.heading.toUpperCase(), cx, y + 40);
  try {
    (ctx as unknown as { letterSpacing: string }).letterSpacing = "0px";
  } catch {}
  y += 170;
  ctx.fillStyle = pal.ink;
  serifFit(ctx, d.award.toUpperCase(), W - 360, 110, `800 {s}px ${COND}`);
  ctx.fillText(d.award.toUpperCase(), cx, y);
  y += 100;
  ctx.fillStyle = pal.soft;
  ctx.font = `500 32px ${BODY}`;
  ctx.fillText("This certificate is proudly presented to", cx, y);
  y += 150;
  ctx.fillStyle = pal.ink;
  serifFit(ctx, d.name, W - 400, 104, `italic 700 {s}px Georgia, "Times New Roman", serif`);
  ctx.fillText(d.name, cx, y);
  // underline
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 480, y + 30);
  ctx.lineTo(cx + 480, y + 30);
  ctx.stroke();
  y += 120;
  ctx.fillStyle = pal.soft;
  serifFit(ctx, d.line, W - 420, 36, `600 {s}px ${BODY}`);
  ctx.fillText(d.line, cx, y);
  y += 64;
  serifFit(ctx, d.event, W - 420, 34, `700 {s}px ${BODY}`);
  ctx.fillStyle = pal.ink;
  ctx.fillText(d.event, cx, y);

  // footer: date (left), seal (centre), signature (right)
  const fy = H - 200;
  ctx.lineWidth = 2;
  ctx.strokeStyle = pal.soft;
  for (const x of [380, W - 380]) {
    ctx.beginPath();
    ctx.moveTo(x - 200, fy);
    ctx.lineTo(x + 200, fy);
    ctx.stroke();
  }
  ctx.fillStyle = pal.ink;
  ctx.font = `700 32px ${BODY}`;
  ctx.fillText(d.date, 380, fy - 18);
  ctx.fillText(d.signName || " ", W - 380, fy - 18);
  ctx.fillStyle = pal.soft;
  ctx.font = `600 24px ${BODY}`;
  ctx.fillText("Date", 380, fy + 38);
  ctx.fillText(d.signRole, W - 380, fy + 38);
  // seal
  const sy = fy - 20;
  ctx.beginPath();
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2, rr = i % 2 ? 96 : 108;
    ctx.lineTo(cx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = tpl === "navy" ? GOLD : pal.accent;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, sy, 78, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255,255,255,.8)";
  ctx.lineWidth = 3;
  ctx.stroke();
  if (d.glyph) {
    const gh = 70, gw = (gh * d.glyph.width) / d.glyph.height;
    ctx.drawImage(d.glyph, cx - gw / 2, sy - gh / 2 - 8, gw, gh);
  }
  ctx.fillStyle = tpl === "navy" ? "#1a1405" : "#fff";
  ctx.font = `800 18px ${COND}`;
  ctx.fillText("INNINGS", cx, sy + 52);
}
