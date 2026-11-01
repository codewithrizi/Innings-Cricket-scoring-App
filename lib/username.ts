/**
 * Usernames double as the public Player ID (stored in users.playerCode).
 * Rules: 3–20 characters, lowercase letters, numbers, underscore or dot,
 * starting with a letter. Older accounts may still hold a "P-XXXXXX" code.
 */
export const USERNAME_HINT = "3–20 letters, numbers, _ or . (start with a letter)";

const RESERVED = new Set([
  "admin", "administrator", "innings", "support", "help", "official", "root", "system", "moderator", "staff",
  "account", "login", "logout", "signup", "register", "settings", "privacy", "terms", "api", "null", "undefined",
]);

export function isLegacyCode(v: string | null | undefined): boolean {
  return !!v && /^P-[0-9A-Z]{5,8}$/.test(v);
}

/** Clean what the user typed ("@Rizi_10 " → "rizi_10"). Returns null if empty. */
export function cleanUsername(raw: string): string {
  return raw.trim().replace(/^@+/, "").toLowerCase();
}

export function usernameError(u: string): string | null {
  if (u.length < 3) return "Username needs at least 3 characters";
  if (u.length > 20) return "Username can be at most 20 characters";
  if (!/^[a-z][a-z0-9_.]*$/.test(u)) return `Username: ${USERNAME_HINT}`;
  if (/[_.]{2}/.test(u) || /[_.]$/.test(u)) return "Username can't end with or repeat _ or .";
  if (RESERVED.has(u)) return "That username is reserved";
  return null;
}

/** "@rizi_10" for usernames, the code as-is for old P- IDs. */
export function displayPlayerId(code: string | null | undefined): string {
  if (!code) return "";
  return isLegacyCode(code) ? code : `@${code}`;
}

/**
 * Everything a typed Player ID could mean: "@Rizi" → ["rizi"],
 * "p-7k3q9x" → ["P-7K3Q9X"], "pakistan" → ["pakistan"] (and the old-style reading too).
 * Usernames never contain "-" and are lowercase, so the two kinds never collide.
 */
export function playerIdKeys(raw: string): string[] {
  const t = raw.trim();
  if (!t) return [];
  const keys: string[] = [];
  const u = cleanUsername(t);
  if (!usernameError(u)) keys.push(u);
  const legacy = t.toUpperCase().replace(/[^0-9A-Z]/g, "");
  if (/^P[0-9A-Z]{5,8}$/.test(legacy)) keys.push(`P-${legacy.slice(1)}`);
  return keys;
}
