"use server";

import { prisma, hasDatabase } from "@/lib/prisma";
import { normaliseCode } from "@/lib/codes";
import { getSessionUser } from "@/lib/session";
import { revalidatePath } from "next/cache";
import { ALL_PERMS } from "@/lib/club-roles";
import { slugify, secureToken } from "@/lib/tokens";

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

/** Quick setup: make a simple club for an organiser who doesn't have one yet (they can edit it later). */
export async function quickClub(name: string, city: string): Promise<{ id?: string; error?: string }> {
  if (!hasDatabase) return { error: "Database is not connected yet." };
  const user = await getSessionUser();
  if (!user) return { error: "Sign in first." };
  const n = name.trim().slice(0, 60), c = city.trim().slice(0, 60);
  if (n.length < 2) return { error: "Write your club or organiser name." };
  if (c.length < 2) return { error: "Write your city." };
  const me = await prisma.user.findUnique({ where: { id: user.id }, select: { name: true, photoUrl: true, image: true } });
  const club = await prisma.club.create({
    data: {
      name: n,
      city: c,
      slug: `${slugify(n)}-${secureToken(3).toLowerCase()}`,
      ownerId: user.id,
      members: { create: { userId: user.id, displayName: me?.name ?? "Club owner", photoUrl: me?.photoUrl ?? me?.image ?? null, role: "OWNER", permissions: [...ALL_PERMS] } },
    },
  });
  revalidatePath("/clubs");
  return { id: club.id };
}
