import { randomBytes } from "node:crypto";

/** URL-safe, unguessable token (128 bits by default). */
export function secureToken(bytes = 16): string {
  return randomBytes(bytes).toString("base64url");
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .slice(0, 60);
}

/** Normalise Pakistani / international phone input to E.164 (+92…). */
export function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/[^\d+]/g, "");
  let p = digits;
  if (p.startsWith("00")) p = "+" + p.slice(2);
  if (p.startsWith("03") && p.length === 11) p = "+92" + p.slice(1);
  if (!p.startsWith("+")) p = "+" + p;
  return /^\+\d{10,15}$/.test(p) ? p : null;
}
