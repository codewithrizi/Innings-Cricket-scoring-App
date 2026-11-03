import { prisma, hasDatabase } from "@/lib/prisma";
import { OVERLAY_LOCKED } from "@/lib/stream";

let cache: { locked: boolean; at: number } | null = null;

/**
 * Do live streams (Go Live + scoreboard link) need an access code right now?
 * Super admin switch in the database; falls back to NEXT_PUBLIC_OVERLAY_LOCKED. Cached 20 s.
 */
export async function overlayLocked(): Promise<boolean> {
  if (cache && Date.now() - cache.at < 20_000) return cache.locked;
  let locked = OVERLAY_LOCKED;
  if (hasDatabase) {
    try {
      const r = await prisma.appSetting.findUnique({ where: { key: "streamLocked" } });
      if (r && typeof r.value === "boolean") locked = r.value;
    } catch {
      /* keep the env default */
    }
  }
  cache = { locked, at: Date.now() };
  return locked;
}

export async function setOverlayLocked(on: boolean) {
  await prisma.appSetting.upsert({ where: { key: "streamLocked" }, create: { key: "streamLocked", value: on }, update: { value: on } });
  cache = { locked: on, at: Date.now() };
}
