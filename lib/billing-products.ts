/**
 * Google Play products (made in Play Console → Monetize). Prices are set per country there
 * (Pakistan Rs, India ₹, everyone else $); the app always shows the price Google gives it.
 */
export const SUBS = {
  proMonthly: { sub: "innings_pro", plan: "monthly" },
  proYearly: { sub: "innings_pro", plan: "yearly" },
  proPlusYearly: { sub: "innings_pro_plus", plan: "yearly" },
} as const;

export const ONE_TIME = {
  match: "golive_match",
  pass30: "golive_pass_30",
  pass50: "golive_pass_50",
} as const;

export type SubKey = keyof typeof SUBS;
export type OneTimeKey = keyof typeof ONE_TIME;

/** Go Live matches a pass covers */
export const PASS_SIZE: Record<string, number> = { [ONE_TIME.pass30]: 30, [ONE_TIME.pass50]: 50 };

/** Free Go Live matches per account (and per phone), each one after a rewarded video */
export const FREE_TRIALS = 5;

/** Go Live matches included in one year of Pro Plus */
export const PRO_PLUS_MATCHES = 200;

/** What the app knows about the signed-in user's purchases */
export interface Plan {
  signedIn: boolean;
  /** Account id, used as the RevenueCat app user id so purchases follow the account */
  uid: string | null;
  /** Ad-free + all posters (Pro or Pro Plus) */
  pro: boolean;
  proPlus: boolean;
  /** ISO date the paid plan runs until */
  until: string | null;
  goLiveCredits: number;
  trialsLeft: number;
  proPlusLeft: number;
}

export const NO_PLAN: Plan = { signedIn: false, uid: null, pro: false, proPlus: false, until: null, goLiveCredits: 0, trialsLeft: 0, proPlusLeft: 0 };
