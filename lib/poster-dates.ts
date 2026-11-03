/** Pakistan-time date ("2026-11-21") and time ("20:00") for poster fields. */
export function pkDate(d: Date | null | undefined): string {
  if (!d) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
export function pkTime(d: Date | null | undefined): string {
  if (!d) return "";
  const t = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
  return t === "00:00" ? "" : t;
}
export const BALL_LABEL: Record<string, string> = { TENNIS: "Tennis ball", TAPE: "Tape ball", HARD_TENNIS: "Hard tennis", LEATHER: "Hard ball", RUBBER: "Rubber ball", PUFF: "Puff ball" };
