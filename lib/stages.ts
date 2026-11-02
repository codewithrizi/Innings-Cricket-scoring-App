/** Match types an admin can pick by hand, and how they map to stage + bracket slot. */
export type MatchType = "GROUP" | "Q1" | "ELIM" | "Q2" | "QF" | "SF" | "FINAL" | "THIRD" | "FRIENDLY";

export const MATCH_TYPES: { value: MatchType; label: string }[] = [
  { value: "GROUP", label: "Group match" },
  { value: "Q1", label: "Qualifier 1" },
  { value: "ELIM", label: "Eliminator" },
  { value: "Q2", label: "Qualifier 2" },
  { value: "QF", label: "Quarter-final" },
  { value: "SF", label: "Semi-final" },
  { value: "FINAL", label: "Final" },
  { value: "THIRD", label: "Third-place match" },
  { value: "FRIENDLY", label: "Friendly" },
];

type Stage = "FRIENDLY" | "LEAGUE" | "GROUP" | "ROUND_OF_16" | "QUARTER_FINAL" | "SEMI_FINAL" | "ELIMINATOR" | "QUALIFIER" | "THIRD_PLACE" | "FINAL";

/** Stage for a picked type; bracket slot is filled in by the caller for numbered rounds. */
export function stageOf(type: MatchType, hasPools: boolean): { stage: Stage; slot: string | null } {
  switch (type) {
    case "GROUP":
      return { stage: hasPools ? "GROUP" : "LEAGUE", slot: null };
    case "Q1":
      return { stage: "QUALIFIER", slot: "Q1" };
    case "Q2":
      return { stage: "QUALIFIER", slot: "Q2" };
    case "ELIM":
      return { stage: "ELIMINATOR", slot: "E" };
    case "QF":
      return { stage: "QUARTER_FINAL", slot: "QF" };
    case "SF":
      return { stage: "SEMI_FINAL", slot: "SF" };
    case "FINAL":
      return { stage: "FINAL", slot: "F" };
    case "THIRD":
      return { stage: "THIRD_PLACE", slot: "3P" };
    default:
      return { stage: "FRIENDLY", slot: null };
  }
}

/** Reverse: which type a stored match is. */
export function typeOf(stage: string, slot: string | null): MatchType {
  if (stage === "QUALIFIER") return slot === "Q2" ? "Q2" : "Q1";
  if (stage === "ELIMINATOR") return "ELIM";
  if (stage === "QUARTER_FINAL") return "QF";
  if (stage === "SEMI_FINAL") return "SF";
  if (stage === "FINAL") return "FINAL";
  if (stage === "THIRD_PLACE") return "THIRD";
  if (stage === "FRIENDLY") return "FRIENDLY";
  return "GROUP";
}

export const STAGE_LABEL: Record<string, string> = {
  FRIENDLY: "Friendly",
  LEAGUE: "League matches",
  GROUP: "Group matches",
  ROUND_OF_16: "Round of 16",
  QUARTER_FINAL: "Quarter-finals",
  SEMI_FINAL: "Semi-finals",
  QUALIFIER: "Qualifiers",
  ELIMINATOR: "Eliminator",
  THIRD_PLACE: "Third place",
  FINAL: "Final",
};

/** Name of one match, e.g. "Qualifier 2", "Semi-final 1", "Final". */
export function matchName(stage: string, slot: string | null): string {
  if (stage === "QUALIFIER") return slot === "Q2" ? "Qualifier 2" : "Qualifier 1";
  if (stage === "ELIMINATOR") return "Eliminator";
  if (stage === "FINAL") return "Final";
  if (stage === "THIRD_PLACE") return "Third-place match";
  const n = slot?.match(/\d+$/)?.[0];
  if (stage === "SEMI_FINAL") return n ? `Semi-final ${n}` : "Semi-final";
  if (stage === "QUARTER_FINAL") return n ? `Quarter-final ${n}` : "Quarter-final";
  if (stage === "ROUND_OF_16") return n ? `Round of 16, match ${n}` : "Round of 16";
  return "";
}

/** Playoff matches in the order they are played. */
export const PLAYOFF_ORDER = ["ROUND_OF_16", "QUARTER_FINAL", "QUALIFIER", "ELIMINATOR", "SEMI_FINAL", "THIRD_PLACE", "FINAL"];
