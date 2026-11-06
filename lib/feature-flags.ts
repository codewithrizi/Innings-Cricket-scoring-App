import { prisma, hasDatabase } from "@/lib/prisma";
import { DEFAULT_FLAGS, FEATURES, type FeatureFlags, type FeatureKey } from "@/lib/features";

let cache: { flags: FeatureFlags; at: number } | null = null;

/** Current switches (database, falling back to the defaults). Cached 20 s per server instance. */
export async function getFlags(): Promise<FeatureFlags> {
  if (cache && Date.now() - cache.at < 20_000) return cache.flags;
  const flags = { ...DEFAULT_FLAGS };
  if (hasDatabase) {
    try {
      const r = await prisma.appSetting.findUnique({ where: { key: "features" } });
      const v = (r?.value ?? {}) as Record<string, unknown>;
      for (const f of FEATURES) if (typeof v[f.key] === "boolean") flags[f.key] = v[f.key] as boolean;
    } catch {
      /* defaults */
    }
  }
  cache = { flags, at: Date.now() };
  return flags;
}

export async function featureOn(key: FeatureKey) {
  return (await getFlags())[key];
}

export async function setFlag(key: FeatureKey, on: boolean): Promise<FeatureFlags> {
  const cur = await getFlags();
  const next = { ...cur, [key]: on };
  await prisma.appSetting.upsert({ where: { key: "features" }, create: { key: "features", value: next }, update: { value: next } });
  cache = { flags: next, at: Date.now() };
  return next;
}
