/** Team logo, or the short name on the team colour when there is no logo. */
export default function TeamLogo({
  team,
  size = 28,
  className = "",
}: {
  team: { shortName?: string; short?: string; logoUrl?: string | null; color?: string | null };
  size?: number;
  className?: string;
}) {
  const label = (team.shortName ?? team.short ?? "").slice(0, 4);
  const style = { width: size, height: size };
  if (team.logoUrl && /^https:\/\//.test(team.logoUrl)) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={team.logoUrl} alt="" loading="lazy" decoding="async" className={`shrink-0 rounded-full bg-white object-cover ${className}`} style={style} />;
  }
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full font-extrabold text-white ${className}`}
      style={{ ...style, background: team.color || "rgb(var(--c-navy))", fontSize: Math.max(9, Math.round(size * 0.3)) }}
    >
      {label}
    </span>
  );
}
