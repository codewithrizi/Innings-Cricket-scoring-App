import type { BallKind } from "@/lib/scoring-engine";

export const BALLS: { kind: BallKind; name: string; rules: string }[] = [
  { kind: "TENNIS", name: "Tennis ball", rules: "International rules" },
  { kind: "HARD", name: "Hard ball", rules: "Leather · international rules" },
  { kind: "TAPE", name: "Tape ball", rules: "International rules" },
  { kind: "PUFF", name: "Puff ball", rules: "Gully rules · one batter, six is out" },
];

export const BALL_NAME: Record<BallKind, string> = { TENNIS: "Tennis", HARD: "Hard ball", TAPE: "Tape ball", PUFF: "Puff ball" };

/** Hand-drawn SVG balls — each type is recognisable at a glance. */
export default function BallIcon({ kind, size = 56, className = "" }: { kind: BallKind; size?: number; className?: string }) {
  const id = `b-${kind}`;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <radialGradient id={`${id}-g`} cx="34%" cy="28%" r="75%">
          {kind === "TENNIS" && (
            <>
              <stop offset="0%" stopColor="#F4FF9E" />
              <stop offset="55%" stopColor="#D7F52A" />
              <stop offset="100%" stopColor="#7E9A0A" />
            </>
          )}
          {kind === "HARD" && (
            <>
              <stop offset="0%" stopColor="#FF8A9B" />
              <stop offset="50%" stopColor="#C81E3A" />
              <stop offset="100%" stopColor="#560818" />
            </>
          )}
          {kind === "TAPE" && (
            <>
              <stop offset="0%" stopColor="#8FD0FF" />
              <stop offset="45%" stopColor="#2A7DF0" />
              <stop offset="100%" stopColor="#082F78" />
            </>
          )}
          {kind === "PUFF" && (
            <>
              <stop offset="0%" stopColor="#FFE1F2" />
              <stop offset="55%" stopColor="#FF7AC6" />
              <stop offset="100%" stopColor="#A3266E" />
            </>
          )}
        </radialGradient>
        <clipPath id={`${id}-c`}>
          <circle cx="32" cy="32" r="26" />
        </clipPath>
      </defs>
      <ellipse cx="32" cy="60" rx="18" ry="3" fill="#000" opacity="0.35" />
      <circle cx="32" cy="32" r="26" fill={`url(#${id}-g)`} />
      <g clipPath={`url(#${id}-c)`}>
        {kind === "TENNIS" && (
          <>
            <path d="M8 18 C 26 24, 26 40, 8 46" stroke="#FFFFFF" strokeWidth="3" fill="none" opacity="0.9" />
            <path d="M56 18 C 38 24, 38 40, 56 46" stroke="#FFFFFF" strokeWidth="3" fill="none" opacity="0.9" />
          </>
        )}
        {kind === "HARD" && (
          <>
            <path d="M14 8 C 30 24, 34 40, 50 58" stroke="#7A0E22" strokeWidth="5" fill="none" />
            <path d="M14 8 C 30 24, 34 40, 50 58" stroke="#FFE3E8" strokeWidth="1.4" strokeDasharray="2.2 2.6" fill="none" transform="translate(-3 1)" />
            <path d="M14 8 C 30 24, 34 40, 50 58" stroke="#FFE3E8" strokeWidth="1.4" strokeDasharray="2.2 2.6" fill="none" transform="translate(3 -1)" />
          </>
        )}
        {kind === "TAPE" && (
          // A tennis ball wound in electrical tape: wide overlapping strips in two directions, shiny plastic
          <>
            {[-24, 62].map((angle, a) => (
              <g key={angle} transform={`rotate(${angle} 32 32)`}>
                {[-13, -1, 11].map((y, i) => (
                  <g key={y}>
                    <path d={`M0 ${32 + y} Q32 ${32 + y + 6} 64 ${32 + y} L64 ${32 + y + 12} Q32 ${32 + y + 18} 0 ${32 + y + 12} Z`} fill="#0B3F9A" opacity={a === 0 ? (i % 2 ? 0.16 : 0.08) : 0.1} />
                    <path d={`M0 ${32 + y} Q32 ${32 + y + 6} 64 ${32 + y}`} stroke="#05245F" strokeWidth="0.9" fill="none" opacity={a === 0 ? 0.45 : 0.3} />
                    <path d={`M0 ${32 + y + 0.9} Q32 ${32 + y + 6.9} 64 ${32 + y + 0.9}`} stroke="#DDEEFF" strokeWidth="0.6" fill="none" opacity={a === 0 ? 0.5 : 0.35} />
                  </g>
                ))}
              </g>
            ))}
            <path d="M20 40 l2.2 0.8 M42 22 l1.8 1.8 M40 46 l2.4 -0.6" stroke="#EAF4FF" strokeWidth="0.7" strokeLinecap="round" opacity="0.5" />
          </>
        )}
        {kind === "PUFF" && (
          <>
            {[
              [20, 22],
              [38, 18],
              [44, 34],
              [28, 40],
              [16, 36],
              [34, 50],
              [48, 48],
            ].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="2.2" fill="#FFFFFF" opacity="0.45" />
            ))}
          </>
        )}
      </g>
      <ellipse cx="23" cy="19" rx="9" ry="5" fill="#FFFFFF" opacity={kind === "TAPE" ? 0.42 : 0.28} transform="rotate(-30 23 19)" />
      {kind === "TAPE" && (
        <>
          <path d="M14 28 Q17 15 30 10" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" fill="none" opacity="0.8" />
          <path d="M44 50 Q50 45 53 38" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" fill="none" opacity="0.35" />
        </>
      )}
    </svg>
  );
}
