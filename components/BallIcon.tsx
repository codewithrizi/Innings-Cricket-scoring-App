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
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="50%" stopColor="#EEF1F4" />
              <stop offset="100%" stopColor="#9EA6B0" />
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
          // White tape ball: tape strips run pole to pole like orange segments, one band wraps round the lower half
          <g transform="translate(32 32) rotate(-38)">
            {[9, 18, 24].flatMap((rx) => [1, 0].map((sweep) => (
              <g key={`${rx}-${sweep}`}>
                <path d={`M0 -26 A${rx} 26 0 0 ${sweep} 0 26`} stroke="#8C949E" strokeWidth="0.8" fill="none" opacity="0.55" />
                <path d={`M0 -26 A${rx + 0.9} 26 0 0 ${sweep} 0 26`} stroke="#FFFFFF" strokeWidth="0.7" fill="none" opacity="0.9" />
              </g>
            )))}
            {[8, 15].map((h) => {
              const r = Math.sqrt(26 * 26 - h * h);
              return (
                <g key={h}>
                  <path d={`M${-r} ${h} A${r} 5 0 0 0 ${r} ${h}`} stroke="#7F8892" strokeWidth="0.9" fill="none" opacity="0.65" />
                  <path d={`M${-r} ${h - 1} A${r} 5 0 0 0 ${r} ${h - 1}`} stroke="#FFFFFF" strokeWidth="0.8" fill="none" opacity="0.9" />
                </g>
              );
            })}
            <path d="M-24.7 8 A24.7 5 0 0 0 24.7 8 L21.3 15 A21.3 5 0 0 1 -21.3 15 Z" fill="#E4E8EC" opacity="0.9" />
          </g>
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
          {[[22, 22], [25, 25], [20, 27], [24, 19]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i % 2 ? 0.7 : 0.5} fill="#8A6A4A" opacity="0.45" />
          ))}
        </>
      )}
    </svg>
  );
}
