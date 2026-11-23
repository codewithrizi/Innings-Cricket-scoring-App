"use server";

import { isTournamentAdmin } from "@/lib/tournament-admin";
import { ALL_PERMS, CLUB_ROLES, CLUB_STAFF_SELECT, DEFAULT_PERMS, cleanPerms, clubHas, type ClubRoleId } from "@/lib/club-roles";
import { playerIdKeys } from "@/lib/username";
import { leadsTeam } from "@/lib/team-leaders";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { notifyUsers } from "@/lib/notify";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma, hasDatabase } from "@/lib/prisma";
import { storeImage } from "@/lib/storage";
import { slugify, secureToken } from "@/lib/tokens";

export type FormResult = { error?: string; ok?: string } | undefined;

async function requireUserId(): Promise<string> {
  const s = await auth();
  if (!s?.user?.id) redirect("/login");
  return s.user.id;
}

const playerSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1).max(60),
  photo: z.string().nullable(),
  photoCut: z.string().nullable().optional(),
  speciality: z.enum(["BATTER", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"]),
  battingStyle: z.enum(["RIGHT_HAND", "LEFT_HAND"]),
  bowlingStyle: z.enum(["NONE", "FAST", "MEDIUM", "LEG_SPIN", "OFF_SPIN"]),
});

const teamSchema = z.object({
  name: z.string().trim().min(2, "Enter the team name").max(60),
  shortName: z.string().trim().min(2, "Short name needs 2–4 letters").max(4),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  logo: z.string().nullable(),
  players: z.array(playerSchema).max(30),
});

// ── Captain: build and submit the team ──────────────────────────────────────

export async function saveTeamRegistration(teamId: string, payload: string, submit: boolean): Promise<FormResult> {
  if (!hasDatabase) return { error: "Database is not connected yet." };
  const userId = await requireUserId();
  const team = await prisma.tournamentTeam.findUnique({ where: { id: teamId }, include: { tournament: { select: { playersPerSide: true } } } });
  if (!team || !(await leadsTeam(userId, team))) return { error: "Only this team's captain or vice-captain can edit it." };

  let data: z.infer<typeof teamSchema>;
  try {
    data = teamSchema.parse(JSON.parse(payload));
  } catch (e) {
    return { error: e instanceof z.ZodError ? e.issues[0]?.message ?? "Check the form" : "Check the form" };
  }
  if (submit && data.players.length < 2) return { error: "Add at least 2 players before submitting." };

  const logoUrl = await storeImage(data.logo, "teams");
  const players = await Promise.all(
    data.players.map(async (p) => ({
      ...p,
      photoUrl: await storeImage(p.photo, "players"),
      photoCutUrl: p.photoCut ? await storeImage(p.photoCut, "players") : p.photo && /^https?:/.test(p.photo) ? undefined : null,
    })),
  );

  const existing = await prisma.teamSquadMember.findMany({ where: { teamId, userId: null }, select: { id: true } });
  const keepIds = new Set(players.filter((p) => p.id).map((p) => p.id!));
  const removeIds = existing.map((e) => e.id).filter((id) => !keepIds.has(id));

  await prisma.$transaction([
    prisma.tournamentTeam.update({
      where: { id: teamId },
      data: {
        name: data.name,
        shortName: data.shortName.toUpperCase(),
        primaryColor: data.color,
        logoUrl,
        registrationStatus: submit ? "SUBMITTED" : team.registrationStatus === "INVITED" ? "DRAFT" : team.registrationStatus === "APPROVED" ? "APPROVED" : team.registrationStatus,
        submittedAt: submit ? new Date() : team.submittedAt,
      },
    }),
    prisma.teamSquadMember.deleteMany({ where: { id: { in: removeIds } } }),
    ...players.map((p) =>
      p.id && keepIds.has(p.id)
        ? // Only players without an account; linked players edit their own details
          prisma.teamSquadMember.updateMany({ where: { id: p.id, teamId, userId: null }, data: { displayName: p.name, photoUrl: p.photoUrl, photoCutUrl: p.photoCutUrl, speciality: p.speciality, battingStyle: p.battingStyle, bowlingStyle: p.bowlingStyle } })
        : prisma.teamSquadMember.create({ data: { teamId, displayName: p.name, photoUrl: p.photoUrl, photoCutUrl: p.photoCutUrl ?? null, speciality: p.speciality, battingStyle: p.battingStyle, bowlingStyle: p.bowlingStyle, isGuest: true } }),
    ),
  ]);
  revalidatePath(`/teams/${teamId}`);
  revalidatePath(`/leagues/${team.tournamentId}`);
  return { ok: submit ? "Sent to the tournament admin for approval." : "Draft saved." };
}

// ── Tournament head: approve or send back ───────────────────────────────────

export async function reviewTeam(teamId: string, decision: "APPROVE" | "REJECT", _: FormResult, form: FormData): Promise<FormResult> {
  if (!hasDatabase) return { error: "Database is not connected yet." };
  const userId = await requireUserId();
  const team = await prisma.tournamentTeam.findUnique({ where: { id: teamId }, include: { tournament: { select: { organizerId: true, id: true } } } });
  if (!team || !(await isTournamentAdmin(userId, team.tournamentId))) return { error: "Only the tournament admin can review teams." };
  const note = String(form.get("note") ?? "").trim().slice(0, 600);
  if (decision === "REJECT" && note.length < 3) return { error: "Write what the captain needs to change." };
  await prisma.tournamentTeam.update({
    where: { id: teamId },
    data: { registrationStatus: decision === "APPROVE" ? "APPROVED" : "REJECTED", reviewNote: decision === "APPROVE" ? null : note, reviewedAt: new Date() },
  });
  notifyUsers([team.captainId], decision === "APPROVE" ? { title: `🎉 ${team.name} approved!`, body: "Your team is in. Check the fixtures and get ready!", url: `/leagues/${team.tournament.id}` } : { title: `✏️ ${team.name}: changes needed`, body: note.slice(0, 140), url: `/leagues/${team.tournament.id}/register` });
  revalidatePath(`/leagues/${team.tournament.id}`);
  revalidatePath(`/teams/${teamId}`);
  return { ok: decision === "APPROVE" ? `${team.name} approved.` : `Sent back to ${team.name}'s captain.` };
}

// ── Pools & playoffs ────────────────────────────────────────────────────────

export async function setTeamPool(teamId: string, form: FormData): Promise<void> {
  const userId = await requireUserId();
  const team = await prisma.tournamentTeam.findUnique({ where: { id: teamId }, include: { tournament: { select: { organizerId: true, id: true } } } });
  if (!team || !(await isTournamentAdmin(userId, team.tournament.id))) return;
  const groupId = String(form.get("groupId") ?? "") || null;
  await prisma.tournamentTeam.update({ where: { id: teamId }, data: { groupId } });
  revalidatePath(`/leagues/${team.tournament.id}`);
}

export async function addPool(tournamentId: string): Promise<void> {
  const userId = await requireUserId();
  const t = await prisma.tournament.findUnique({ where: { id: tournamentId }, include: { groups: true } });
  if (!t || !(await isTournamentAdmin(userId, t.id))) return;
  const name = `Pool ${String.fromCharCode(65 + t.groups.length)}`;
  await prisma.tournamentGroup.create({ data: { tournamentId, name, order: t.groups.length } });
  await prisma.tournament.update({ where: { id: tournamentId }, data: { groupCount: t.groups.length + 1 } });
  revalidatePath(`/leagues/${tournamentId}`);
}

// ── Clubs ───────────────────────────────────────────────────────────────────

const clubSchema = z.object({
  name: z.string().trim().min(2, "Enter the club name").max(60),
  city: z.string().trim().min(2, "Enter the city").max(60),
  year: z
    .string()
    .trim()
    .refine((v) => /^\d{4}$/.test(v) && +v >= 1850 && +v <= new Date().getFullYear(), "Enter the year the club was founded, for example 2015"),
  balls: z.array(z.enum(["LEATHER", "TENNIS", "TAPE", "PUFF"])).min(1, "Pick at least one ball type"),
  about: z.string().trim().max(300).optional().default(""),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  logo: z.string().nullable(),
  players: z.array(playerSchema).max(60).optional().default([]),
});

export async function saveClub(clubId: string | null, payload: string): Promise<FormResult & { id?: string }> {
  if (!hasDatabase) return { error: "Database is not connected yet." };
  const userId = await requireUserId();
  let data: z.infer<typeof clubSchema>;
  try {
    data = clubSchema.parse(JSON.parse(payload));
  } catch (e) {
    return { error: e instanceof z.ZodError ? e.issues[0]?.message ?? "Check the form" : "Check the form" };
  }
  if (clubId) {
    const club = await prisma.club.findUnique({ where: { id: clubId }, select: CLUB_STAFF_SELECT });
    if (!clubHas(club, userId, "EDIT_CLUB")) return { error: "Only the club owner, or a member allowed to edit the club, can change it." };
  }
  const logoUrl = await storeImage(data.logo, "clubs");
  const details = { name: data.name, city: data.city, establishedYear: +data.year, ballTypes: [...new Set(data.balls)], about: data.about || null, primaryColor: data.color, ...(logoUrl || !data.logo ? { logoUrl } : {}) };

  if (clubId) {
    await prisma.club.update({ where: { id: clubId }, data: details });
  } else {
    const me = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, photoUrl: true, image: true, playingRole: true, battingStyle: true, bowlingStyle: true } });
    const club = await prisma.club.create({
      data: {
        ...details,
        slug: `${slugify(data.name)}-${secureToken(3).toLowerCase()}`,
        ownerId: userId,
        // The person who creates the club joins it as its owner
        members: {
          create: {
            userId,
            displayName: me?.name ?? "Club owner",
            photoUrl: me?.photoUrl ?? me?.image ?? null,
            role: "OWNER",
            permissions: [...ALL_PERMS],
            ...(me?.playingRole ? { speciality: me.playingRole } : {}),
            ...(me?.battingStyle ? { battingStyle: me.battingStyle } : {}),
            ...(me?.bowlingStyle ? { bowlingStyle: me.bowlingStyle } : {}),
          },
        },
      },
    });
    clubId = club.id;
  }
  revalidatePath(`/clubs/${clubId}`);
  revalidatePath("/clubs");
  return { ok: "Club saved.", id: clubId };
}

// ── Club members: roles and permissions (owner decides) ─────────────────────────

const roleSchema = z.enum(["ADMIN", "MANAGER", "SCORER", "CAPTAIN", "COACH", "PLAYER"]);

async function clubForMembers(clubId: string) {
  return prisma.club.findUnique({ where: { id: clubId }, select: CLUB_STAFF_SELECT });
}

/** Add a member by username / Player ID. Owner, or members with "Manage members". New members join as Player. */
export async function addClubMember(clubId: string, rawCode: string): Promise<FormResult> {
  if (!hasDatabase) return { error: "Database is not connected yet." };
  const me = await requireUserId();
  const club = await clubForMembers(clubId);
  if (!clubHas(club, me, "MEMBERS")) return { error: "Only the club owner, or a member allowed to manage members, can add people." };
  const keys = playerIdKeys(rawCode);
  if (keys.length === 0) return { error: "Type the player's username, for example @username" };
  const u = await prisma.user.findFirst({ where: { playerCode: { in: keys } }, select: { id: true, name: true, photoUrl: true, image: true, playingRole: true, battingStyle: true, bowlingStyle: true } });
  if (!u) return { error: `No player found with username ${rawCode.trim()}.` };
  const dup = await prisma.clubMember.findFirst({ where: { clubId, userId: u.id }, select: { id: true } });
  if (dup) return { error: `${u.name ?? "This player"} is already in the club.` };
  await prisma.clubMember.create({
    data: {
      clubId,
      userId: u.id,
      displayName: u.name ?? "Player",
      photoUrl: u.photoUrl ?? u.image ?? null,
      role: "PLAYER",
      permissions: [],
      ...(u.playingRole ? { speciality: u.playingRole } : {}),
      ...(u.battingStyle ? { battingStyle: u.battingStyle } : {}),
      ...(u.bowlingStyle ? { bowlingStyle: u.bowlingStyle } : {}),
    },
  });
  revalidatePath(`/clubs/${clubId}`);
  const cn = await prisma.club.findUnique({ where: { id: clubId }, select: { name: true } });
  notifyUsers([u.id], { title: `🙌 Welcome to ${cn?.name ?? "the club"}!`, body: "Aap club ke member ban gaye. Matches, events aur stats sab ek jagah.", url: `/clubs/${clubId}` });
  return { ok: `${u.name ?? "Player"} added to the club.` };
}

/** Add a follower to the club. Only the owner can give a role other than Player (with that role's default permissions). */
export async function addFollowerAsMember(clubId: string, userId: string, rawRole: string): Promise<FormResult> {
  if (!hasDatabase) return { error: "Database is not connected yet." };
  const me = await requireUserId();
  const club = await clubForMembers(clubId);
  if (!clubHas(club, me, "MEMBERS")) return { error: "Only the club owner, or a member allowed to manage members, can add people." };
  const role = (CLUB_ROLES.some((r) => r.id === rawRole) && rawRole !== "OWNER" ? rawRole : "PLAYER") as ClubRoleId;
  if (role !== "PLAYER" && club?.ownerId !== me) return { error: "Only the club owner can give roles." };
  const follows = await prisma.clubFollow.findUnique({ where: { clubId_userId: { clubId, userId } }, select: { id: true } });
  if (!follows) return { error: "This player doesn't follow the club." };
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, photoUrl: true, image: true, playingRole: true, battingStyle: true, bowlingStyle: true } });
  if (!u) return { error: "Player not found." };
  const dup = await prisma.clubMember.findFirst({ where: { clubId, userId }, select: { id: true } });
  if (dup) return { error: `${u.name ?? "This player"} is already in the club.` };
  await prisma.clubMember.create({
    data: {
      clubId,
      userId,
      displayName: u.name ?? "Player",
      photoUrl: u.photoUrl ?? u.image ?? null,
      role,
      permissions: [...(DEFAULT_PERMS[role] ?? [])],
      ...(u.playingRole ? { speciality: u.playingRole } : {}),
      ...(u.battingStyle ? { battingStyle: u.battingStyle } : {}),
      ...(u.bowlingStyle ? { bowlingStyle: u.bowlingStyle } : {}),
    },
  });
  revalidatePath(`/clubs/${clubId}`);
  const label = CLUB_ROLES.find((r) => r.id === role)?.label ?? "Player";
  const cn = await prisma.club.findUnique({ where: { id: clubId }, select: { name: true } });
  notifyUsers([userId], { title: `🙌 You're in ${cn?.name ?? "the club"}!`, body: role === "PLAYER" ? "Welcome to the squad. Matches, events aur stats sab ek jagah." : `Aap ab club ke ${label} hain. Let's build something big!`, url: `/clubs/${clubId}` });
  return { ok: `${u.name ?? "Player"} added as ${label}.` };
}

/** Owner only: set a member's role and permissions. */
export async function setClubMemberAccess(memberId: string, role: string, permissions: string[]): Promise<FormResult> {
  if (!hasDatabase) return { error: "Database is not connected yet." };
  const me = await requireUserId();
  const m = await prisma.clubMember.findUnique({ where: { id: memberId }, select: { clubId: true, role: true, userId: true, club: { select: { ownerId: true } } } });
  if (!m) return { error: "Member not found." };
  if (m.club.ownerId !== me) return { error: "Only the club owner can give roles and permissions." };
  if (m.role === "OWNER" || m.userId === m.club.ownerId) return { error: "The owner always has every permission." };
  const r = roleSchema.safeParse(role);
  if (!r.success) return { error: "Pick a role." };
  await prisma.clubMember.update({ where: { id: memberId }, data: { role: r.data, permissions: cleanPerms(permissions) } });
  revalidatePath(`/clubs/${m.clubId}`);
  return { ok: "Saved." };
}

/** Remove a member. Owner, or members with "Manage members" (they cannot remove the owner or other staff). */
export async function removeClubMember(memberId: string): Promise<FormResult> {
  if (!hasDatabase) return { error: "Database is not connected yet." };
  const me = await requireUserId();
  const m = await prisma.clubMember.findUnique({ where: { id: memberId }, select: { clubId: true, role: true, userId: true, permissions: true } });
  if (!m) return { error: "Member not found." };
  const club = await clubForMembers(m.clubId);
  if (!clubHas(club, me, "MEMBERS")) return { error: "You can't remove members from this club." };
  if (m.role === "OWNER" || m.userId === club?.ownerId) return { error: "The club owner can't be removed." };
  if (club?.ownerId !== me && m.permissions.length > 0) return { error: "Only the owner can remove a member who has permissions." };
  await prisma.clubMember.delete({ where: { id: memberId } });
  revalidatePath(`/clubs/${m.clubId}`);
  return { ok: "Member removed." };
}

// ── Scoring access: captain (or admin) chooses who can score the team's matches ──

async function requireScorerManager(teamId: string): Promise<void> {
  if (!hasDatabase) throw new Error("Database is not connected yet.");
  const me = await requireUserId();
  const { canManageScorers } = await import("@/lib/scoring-access");
  if (!(await canManageScorers(me, teamId))) throw new Error("Only the captain, vice-captain or tournament admin can change scoring access.");
}

export async function setSquadScoring(teamId: string, on: boolean): Promise<void> {
  await requireScorerManager(teamId);
  await prisma.tournamentTeam.update({ where: { id: teamId }, data: { squadCanScore: on } });
  revalidatePath(`/teams/${teamId}`);
}

export async function setPlayerScoring(teamId: string, memberId: string, on: boolean): Promise<void> {
  await requireScorerManager(teamId);
  const row = await prisma.teamSquadMember.findUnique({ where: { id: memberId }, select: { teamId: true } });
  if (!row || row.teamId !== teamId) throw new Error("Player not in this team.");
  await prisma.teamSquadMember.update({ where: { id: memberId }, data: { canScore: on } });
  revalidatePath(`/teams/${teamId}`);
}

/** Captain picks the vice-captain (one per team). Pass null to clear. */
export async function setViceCaptain(teamId: string, memberId: string | null): Promise<void> {
  if (!hasDatabase) throw new Error("Database is not connected yet.");
  const me = await requireUserId();
  const { canPickViceCaptain } = await import("@/lib/scoring-access");
  if (!(await canPickViceCaptain(me, teamId))) throw new Error("Only the captain or tournament admin can pick the vice-captain.");
  if (memberId) {
    const row = await prisma.teamSquadMember.findUnique({ where: { id: memberId }, select: { teamId: true, role: true } });
    if (!row || row.teamId !== teamId || row.role === "TEAM_CAPTAIN") throw new Error("Pick a player from this squad.");
  }
  await prisma.$transaction([
    prisma.teamSquadMember.updateMany({ where: { teamId, role: "VICE_CAPTAIN" }, data: { role: "PLAYER" } }),
    ...(memberId ? [prisma.teamSquadMember.update({ where: { id: memberId }, data: { role: "VICE_CAPTAIN" } })] : []),
  ]);
  revalidatePath(`/teams/${teamId}`);
}

export async function setPlayerStreaming(teamId: string, memberId: string, on: boolean): Promise<void> {
  await requireScorerManager(teamId);
  const row = await prisma.teamSquadMember.findUnique({ where: { id: memberId }, select: { teamId: true } });
  if (!row || row.teamId !== teamId) throw new Error("Player not in this team.");
  await prisma.teamSquadMember.update({ where: { id: memberId }, data: { canStream: on } });
  revalidatePath(`/teams/${teamId}`);
}

// ── Follow a club: its tournaments then show first on Home ──
export async function toggleFollowClub(clubId: string): Promise<void> {
  if (!hasDatabase) return;
  const me = await requireUserId();
  const existing = await prisma.clubFollow.findUnique({ where: { clubId_userId: { clubId, userId: me } } });
  if (existing) await prisma.clubFollow.delete({ where: { id: existing.id } });
  else await prisma.clubFollow.create({ data: { clubId, userId: me } });
  revalidatePath(`/clubs/${clubId}`);
  revalidatePath("/");
}
