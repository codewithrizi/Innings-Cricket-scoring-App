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
  { key: "rainRule", title: "Rain rule (cut overs, revised target)", desc: "Scorer can cut the overs for rain or lost time; the chase gets a revised target (average run-rate method, or the umpire's DLS target).", def: true },
  { key: "records", title: "Personal records", desc: "Best score, best bowling, fastest fifty and longest innings on player profiles.", def: true },
  { key: "certificates", title: "Certificates", desc: "Organisers make winner, runner-up and best player certificates (image and PDF).", def: true },
  { key: "weeklySummary", title: "Weekly summary notification", desc: "Sunday evening: \"Is hafte aap ne 145 runs banaye, 6 wickets liye 🔥\" for players who played that week.", def: true },
  { key: "badges", title: "Badges and achievements", desc: "Badges on player profiles and the \"New badge\" notification.", def: true },
  { key: "missions", title: "Missions", desc: "Run, wicket, match, six, catch and win targets (100 → 200 → 300…) with Bronze/Silver/Gold/Diamond levels, the \"Mission complete\" notification and a share poster.", def: true },
] as const;

export type FeatureKey = (typeof FEATURES)[number]["key"];
export type FeatureFlags = Record<FeatureKey, boolean>;

export const DEFAULT_FLAGS = Object.fromEntries(FEATURES.map((f) => [f.key, f.def])) as FeatureFlags;
