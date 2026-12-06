/**
 * Innings app design: light canvas, purple accent, big bold numbers.
 * (Old names like `navy` / `green` are kept as aliases so every screen picks up the new look.)
 */
const purple = "#7B3FE4";
const purpleDeep = "#5B21B6";
const purpleSoft = "#EFE7FD";

export const C = {
  // core
  bg: "#F4F3F8",
  card: "#FFFFFF",
  ink: "#0B0B12",
  ink2: "#3A3A48",
  muted: "#8A8A99",
  faint: "#B9B9C6",
  border: "#ECEBF2",
  purple,
  purpleDeep,
  purpleSoft,
  purpleMid: "#A77BEA",
  black: "#0B0B12",
  red: "#D7263D",
  redSoft: "#FDE7EA",
  gold: "#F5B700",
  goldSoft: "#FFF4D1",
  blue: "#1A6FE0",
  blueSoft: "#E3EEFF",
  mintDot: "#22C55E",
  white: "#FFFFFF",
  // aliases used by older screens
  canvas: "#F4F3F8",
  navy: "#0B0B12",
  navy2: "#1A1A24",
  navy3: "#2A2A38",
  line: "#2E2E3C",
  mint: purple,
  green: purple,
  greenGlow: "#A77BEA",
  greenDeep: purpleDeep,
};

export const R = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 };

export const shadow = {
  shadowColor: "#2A1060",
  shadowOpacity: 0.07,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 6 },
  elevation: 2,
};

/** Small uppercase, widely spaced section labels ("BATTING", "BOWLING") */
export const caps = { fontSize: 12, fontWeight: "700" as const, letterSpacing: 2.2, color: C.muted, textTransform: "uppercase" as const };
