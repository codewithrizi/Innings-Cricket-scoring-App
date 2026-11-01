import { randomInt } from "node:crypto";

// No 0/O/1/I/L — easy to read out loud and type on a phone.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function publicCode(prefix: "P" | "T", length = 6): string {
  let s = "";
  for (let i = 0; i < length; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return `${prefix}-${s}`;
}

/** Normalise what a user typed ("p 7k3q9x", "P7K3Q9X") to the stored form. */
export function normaliseCode(raw: string, prefix: "P" | "T"): string | null {
  const s = raw.toUpperCase().replace(/[^0-9A-Z]/g, "");
  const body = s.startsWith(prefix) ? s.slice(1) : s;
  return /^[0-9A-Z]{5,8}$/.test(body) ? `${prefix}-${body}` : null;
}
