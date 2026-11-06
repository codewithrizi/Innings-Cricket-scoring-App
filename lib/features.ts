/**
 * Feature switches the owner turns on or off in the admin panel (Features tab).
 * Every new update gets an entry here, so it can be switched off instantly without a new release.
 */
export const FEATURES = [
  { key: "ads", title: "Ads", desc: "Banner, full-screen ads at innings and match end, and \"watch a video\" unlocks for premium posters and Go Live. Turn on after the free first month.", def: process.env.NEXT_PUBLIC_ADS_ENABLED === "true" },
  { key: "scorecardShare", title: "Scorecard share (image and PDF)", desc: "Share button on matches that makes a full scorecard image or PDF.", def: true },
  { key: "potm", title: "Player of the Match", desc: "Player of the Match strip on finished matches, the POTM poster and the POTM notification.", def: true },
  { key: "awards", title: "Tournament awards", desc: "Player of the Tournament, best batter and best bowler posters on tournament pages.", def: true },
  { key: "registration", title: "Tournament registration with entry fee", desc: "Organisers open online registration with entry fee and payment details; teams register and send the payment proof.", def: true },
  { key: "badges", title: "Badges and achievements", desc: "Badges on player profiles and the \"New badge\" notification.", def: true },
] as const;

export type FeatureKey = (typeof FEATURES)[number]["key"];
export type FeatureFlags = Record<FeatureKey, boolean>;

export const DEFAULT_FLAGS = Object.fromEntries(FEATURES.map((f) => [f.key, f.def])) as FeatureFlags;
