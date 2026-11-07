import { prisma } from "@/lib/prisma";

export interface HeadToHead {
  a: string;
  b: string;
  played: number;
  aWins: number;
  bWins: number;
  other: number;
  /** most recent first */
  last: { id: string; winner: "a" | "b" | null; summary: string; at: string }[];
}

const norm = (s: string) => s.trim().toLowerCase();

/** Who won: read from the result line ("Street Strikers won by 3 runs"). */
function winnerOf(summary: string | null, a: string, b: string): "a" | "b" | null {
  const s = norm(summary ?? "");
  if (s.startsWith(`${norm(a)} won`)) return "a";
  if (s.startsWith(`${norm(b)} won`)) return "b";
  return null;
}

/** Every finished match between two teams (friendly and tournament), by team name. */
export async function headToHead(a: string, b: string): Promise<HeadToHead> {
  const rows = await prisma.liveMatch.findMany({
    where: {
      status: "COMPLETED",
      OR: [
        { teamAName: { equals: a.trim(), mode: "insensitive" }, teamBName: { equals: b.trim(), mode: "insensitive" } },
        { teamAName: { equals: b.trim(), mode: "insensitive" }, teamBName: { equals: a.trim(), mode: "insensitive" } },
      ],
    },
    orderBy: { updatedAt: "desc" },
    take: 300,
    select: { id: true, resultSummary: true, updatedAt: true },
  });
  const out: HeadToHead = { a, b, played: rows.length, aWins: 0, bWins: 0, other: 0, last: [] };
  for (const r of rows) {
    const w = winnerOf(r.resultSummary, a, b);
    if (w === "a") out.aWins++;
    else if (w === "b") out.bWins++;
    else out.other++;
    if (out.last.length < 5) out.last.push({ id: r.id, winner: w, summary: r.resultSummary ?? "", at: r.updatedAt.toISOString() });
  }
  return out;
}

export interface Rival {
  vs: string;
  played: number;
  won: number;
  lost: number;
}

/** A team's most-played opponents with the win/loss record against each. */
export async function rivalsOf(name: string, take = 5): Promise<Rival[]> {
  const n = name.trim();
  const rows = await prisma.liveMatch.findMany({
    where: { status: "COMPLETED", OR: [{ teamAName: { equals: n, mode: "insensitive" } }, { teamBName: { equals: n, mode: "insensitive" } }] },
    select: { teamAName: true, teamBName: true, resultSummary: true },
    take: 500,
  });
  const map = new Map<string, Rival>();
  for (const r of rows) {
    const vs = norm(r.teamAName) === norm(n) ? r.teamBName : r.teamAName;
    if (!vs || norm(vs) === norm(n)) continue;
    const k = norm(vs);
    const cur = map.get(k) ?? { vs, played: 0, won: 0, lost: 0 };
    cur.played++;
    const w = winnerOf(r.resultSummary, n, vs);
    if (w === "a") cur.won++;
    else if (w === "b") cur.lost++;
    map.set(k, cur);
  }
  return [...map.values()].filter((x) => x.played >= 2).sort((x, y) => y.played - x.played).slice(0, take);
}
