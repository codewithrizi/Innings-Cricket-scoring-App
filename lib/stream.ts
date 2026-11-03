import { randomInt } from "node:crypto";

/** Live-stream overlay needs an access code. Set NEXT_PUBLIC_OVERLAY_LOCKED=false to make it free for everyone. */
export const OVERLAY_LOCKED = process.env.NEXT_PUBLIC_OVERLAY_LOCKED !== "false";

const ALPHA = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // no 0/O, 1/I

/** e.g. "INN-7K3Q-9XTM" */
export function newTokenCode(): string {
  let s = "";
  for (let i = 0; i < 8; i++) s += ALPHA[randomInt(ALPHA.length)];
  return `INN-${s.slice(0, 4)}-${s.slice(4)}`;
}

/** Whatever the user typed ("inn 7k3q 9xtm", "7K3Q9XTM") → stored form, or null. */
export function normaliseToken(raw: string): string | null {
  let s = raw.toUpperCase().replace(/[^0-9A-Z]/g, "");
  if (s.startsWith("INN")) s = s.slice(3);
  if (!/^[2-9A-HJ-NP-Z]{8}$/.test(s)) return null;
  return `INN-${s.slice(0, 4)}-${s.slice(4)}`;
}

export function overlayKey(): string {
  let s = "";
  for (let i = 0; i < 20; i++) s += ALPHA[randomInt(ALPHA.length)];
  return s.toLowerCase();
}
