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
              <stop offset="0%" stopColor="#BFE3FF" />
              <stop offset="55%" stopColor="#3BA3FF" />
              <stop offset="100%" stopColor="#0B4C8F" />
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
          <>
            <rect x="0" y="20" width="64" height="9" fill="#0E3C72" opacity="0.55" transform="rotate(-18 32 32)" />
            <rect x="0" y="36" width="64" height="9" fill="#0E3C72" opacity="0.55" transform="rotate(-18 32 32)" />
            <rect x="0" y="20" width="64" height="2" fill="#FFFFFF" opacity="0.35" transform="rotate(-18 32 32)" />
            <rect x="0" y="36" width="64" height="2" fill="#FFFFFF" opacity="0.35" transform="rotate(-18 32 32)" />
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
      <ellipse cx="23" cy="19" rx="9" ry="5" fill="#FFFFFF" opacity="0.28" transform="rotate(-30 23 19)" />
    </svg>
  );
}
