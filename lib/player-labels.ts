/** Plain constants (server + client safe). */
export type Speciality = "BATTER" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER";
export type BattingStyle = "RIGHT_HAND" | "LEFT_HAND";
export type BowlingStyle = "NONE" | "FAST" | "MEDIUM" | "LEG_SPIN" | "OFF_SPIN";

export const SPECIALITY_LABEL: Record<Speciality, string> = { BATTER: "Batter", BOWLER: "Bowler", ALL_ROUNDER: "All-rounder", WICKET_KEEPER: "Wicket-keeper" };
export const BOWLING_LABEL: Record<BowlingStyle, string> = { NONE: "Doesn't bowl", FAST: "Fast", MEDIUM: "Medium", LEG_SPIN: "Leg spin", OFF_SPIN: "Off spin" };
export const BATTING_LABEL: Record<BattingStyle, string> = { RIGHT_HAND: "Right-hand bat", LEFT_HAND: "Left-hand bat" };
