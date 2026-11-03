"use server";

import { prisma, hasDatabase } from "@/lib/prisma";
import { normaliseCode } from "@/lib/codes";
import { getSessionUser } from "@/lib/session";

export interface QuickTeam {
  code: string;
  name: string;
  shortName: string;
  logoUrl: string | null;
  color: string;
  players: { name: string; userId: string | null; captain: boolean; keeper: boolean }[];
}

async function load(where: { code: string } | { id: string }): Promise<QuickTeam | null> {
  const t = await prisma.team.findUnique({
    where: where as never,
    select: { code: true, name: true, shortName: true, logoUrl: true, primaryColor: true, players: { orderBy: [{ isCaptain: "desc" }, { joinedAt: "asc" }], select: { displayName: true, userId: true, isCaptain: true, speciality: true } } },
  });
  if (!t) return null;
  return {
    code: t.code,
    name: t.name,
    shortName: t.shortName,
    logoUrl: t.logoUrl && t.logoUrl.startsWith("https://") ? t.logoUrl : null,
    color: t.primaryColor,
    players: t.players.map((p) => ({ name: p.displayName, userId: p.userId, captain: p.isCaptain, keeper: p.speciality === "WICKET_KEEPER" })),
  };
}

/** Quick match: fill a side from a Team ID (T-XXXXXX). Linked players keep their career stats. */
export async function quickTeamByCode(raw: string): Promise<QuickTeam | { error: string }> {
  if (!hasDatabase) return { error: "Database is not connected yet." };
  const code = normaliseCode(raw, "T");
  if (!code) return { error: "Team IDs look like T-ABC123." };
  const t = await load({ code });
  return t ?? { error: `No team found with ID ${code}.` };
}

/** Teams the signed-in user owns or plays for (for one-tap picking). */
export async function myQuickTeams(): Promise<{ code: string; name: string }[]> {
  if (!hasDatabase) return [];
  const me = await getSessionUser();
  if (!me) return [];
  const rows = await prisma.team.findMany({ where: { OR: [{ ownerId: me.id }, { players: { some: { userId: me.id } } }] }, orderBy: { updatedAt: "desc" }, take: 8, select: { code: true, name: true } });
  return rows;
}
