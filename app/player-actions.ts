"use server";

import { CLUB_STAFF_SELECT, clubHas } from "@/lib/club-roles";
import { adminOf, isTournamentAdmin } from "@/lib/tournament-admin";
import { leadsTeam } from "@/lib/team-leaders";

import { redirect } from "next/navigation";
import { claimPastMatches } from "@/lib/claim-history";
import { revalidatePath } from "next/cache";
import { notifyAddedToTeam } from "@/lib/notify";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma, hasDatabase } from "@/lib/prisma";
import { storeImage } from "@/lib/storage";
import { normaliseCode, publicCode } from "@/lib/codes";
import { cleanUsername, playerIdKeys, usernameError } from "@/lib/username";
import { ensurePlayerCode } from "@/lib/profile";
import { secureToken } from "@/lib/tokens";

export type ActionResult = { error?: string; ok?: string } | undefined;

async function userId(): Promise<string> {
  const s = await auth();
  if (!s?.user?.id) redirect("/login");
  return s.user.id;
}

const roles = z.enum(["BATTER", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"]);
const bat = z.enum(["RIGHT_HAND", "LEFT_HAND"]);
const bowl = z.enum(["NONE", "FAST", "MEDIUM", "LEG_SPIN", "OFF_SPIN"]);

// ── Player profile ──────────────────────────────────────────────────────────

export async function saveProfile(payload: string): Promise<ActionResult> {
  if (!hasDatabase) return { error: "Database is not connected yet." };
  const id = await userId();
  const parsed = z
    .object({ username: z.string().optional().default(""), name: z.string().trim().min(2, "Enter your name").max(60), city: z.string().trim().max(60).optional().default(""), photo: z.string().nullable(), photoCut: z.string().nullable().optional(), playingRole: roles, battingStyle: bat, bowlingStyle: bowl })
    .safeParse(JSON.parse(payload));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form" };
  const d = parsed.data;
  const username = cleanUsername(d.username);
  if (!username) {
    const cur = await prisma.user.findUnique({ where: { id }, select: { playerCode: true } });
    if (!cur?.playerCode || /^P-/.test(cur.playerCode)) return { error: "Choose a username. It becomes your Player ID." };
  }
  if (username) {
    const bad = usernameError(username);
    if (bad) return { error: bad };
    const taken = await prisma.user.findFirst({ where: { playerCode: username, NOT: { id } }, select: { id: true } });
    if (taken) return { error: `@${username} is already taken. Try another.` };
  }
  const photoUrl = await storeImage(d.photo, "players");
  const before = await prisma.user.findUnique({ where: { id }, select: { photoUrl: true, image: true, photoCutUrl: true } });
  // New photo → new cut-out (or none yet); same photo → keep the old cut-out
  const samePhoto = !!photoUrl && photoUrl === (before?.photoUrl ?? before?.image);
  const newCut = d.photoCut ? await storeImage(d.photoCut, "players") : null;
  const photoCutUrl = !photoUrl ? null : newCut ?? (samePhoto ? before?.photoCutUrl ?? null : null);
  await prisma.user.update({ where: { id }, data: { ...(username ? { playerCode: username } : {}), name: d.name, city: d.city || null, photoUrl, photoCutUrl, playingRole: d.playingRole, battingStyle: d.battingStyle, bowlingStyle: d.bowlingStyle } });
  await ensurePlayerCode(id);
  // Keep linked team rows in sync with the player's own profile
  await prisma.teamPlayer.updateMany({ where: { userId: id }, data: { displayName: d.name, speciality: d.playingRole, battingStyle: d.battingStyle, bowlingStyle: d.bowlingStyle, ...(photoUrl ? { photoUrl } : {}) } });
  if (photoUrl) await prisma.teamSquadMember.updateMany({ where: { userId: id }, data: { photoUrl } });
  revalidatePath("/account/profile");
  revalidatePath("/account");
  return { ok: "Profile saved." };
}

/** Captain types a Player ID → we return the public profile to add to the team. */
export async function lookupPlayer(rawCode: string): Promise<{ error?: string; player?: { userId: string; code: string; name: string; photo: string | null; speciality: z.infer<typeof roles>; battingStyle: z.infer<typeof bat>; bowlingStyle: z.infer<typeof bowl> } }> {
  if (!hasDatabase) return { error: "Database is not connected yet." };
  await userId();
  const keys = playerIdKeys(rawCode);
  if (keys.length === 0) return { error: "Type the player's username, for example @username" };
  const u = await prisma.user.findFirst({ where: { playerCode: { in: keys } }, select: { playerCode: true, id: true, name: true, image: true, photoUrl: true, playingRole: true, battingStyle: true, bowlingStyle: true } });
  if (!u) return { error: `No player found with username ${rawCode.trim()}.` };
  const code = u.playerCode!;
  return {
    player: { userId: u.id, code, name: u.name ?? "Player", photo: u.photoUrl ?? u.image ?? null, speciality: u.playingRole ?? "ALL_ROUNDER", battingStyle: u.battingStyle ?? "RIGHT_HAND", bowlingStyle: u.bowlingStyle ?? "NONE" },
  };
}

/** Live "is this username free?" check for the sign-up and profile forms. */
export async function checkUsername(raw: string): Promise<{ ok: boolean; message: string }> {
  const u = cleanUsername(raw);
  const bad = usernameError(u);
  if (bad) return { ok: false, message: bad };
  if (!hasDatabase) return { ok: true, message: "" };
  const s = await auth();
  const taken = await prisma.user.findFirst({ where: { playerCode: u, ...(s?.user?.id ? { NOT: { id: s.user.id } } : {}) }, select: { id: true } });
  return taken ? { ok: false, message: `@${u} is already taken` } : { ok: true, message: `@${u} is available` };
}

/** Free usernames made from the player's name, e.g. "rizwan_27", "rizwan_84", "rizwantahir_5". */
export async function suggestUsernames(name: string): Promise<string[]> {
  const words = name.toLowerCase().normalize("NFKD").replace(/[^a-z\s]/g, "").split(/\s+/).filter(Boolean);
  let base = (words[0] ?? "").slice(0, 14);
  if (base.length < 3) base = (words.join("") || "player").slice(0, 14);
  if (base.length < 3 || usernameError(base)) base = "player";
  const both = words.length > 1 ? (words[0] + words[1]).slice(0, 15) : null;
  const tries: string[] = [];
  const n = () => String(Math.floor(Math.random() * 90) + 10);
  for (let i = 0; i < 6; i++) tries.push(`${base}_${n()}`);
  if (both) tries.push(`${both}_${n()}`, both);
  for (let i = 0; i < 4; i++) tries.push(`${base}_${Math.floor(Math.random() * 900) + 100}`);
  const valid = [...new Set(tries)].filter((u) => !usernameError(u));
  if (!hasDatabase) return valid.slice(0, 3);
  const s = await auth();
  const taken = new Set((await prisma.user.findMany({ where: { playerCode: { in: valid }, ...(s?.user?.id ? { NOT: { id: s.user.id } } : {}) }, select: { playerCode: true } })).map((u) => u.playerCode));
  return valid.filter((u) => !taken.has(u)).slice(0, 3);
}

// ── Standalone teams ────────────────────────────────────────────────────────

const teamPlayer = z.object({
  id: z.string().optional(),
  userId: z.string().optional().nullable(),
  name: z.string().trim().min(1).max(60),
  photo: z.string().nullable(),
  photoCut: z.string().nullable().optional(),
  speciality: roles,
  battingStyle: bat,
  bowlingStyle: bowl,
});

const squadSchema = z.object({
  name: z.string().trim().min(2, "Enter the team name").max(60),
  shortName: z.string().trim().min(2, "Short name needs 2–4 letters").max(4),
  city: z.string().trim().max(60).optional().default(""),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  logo: z.string().nullable(),
  clubId: z.string().optional().nullable(),
  players: z.array(teamPlayer).max(40),
});

export async function saveSquad(teamId: string | null, payload: string): Promise<ActionResult & { id?: string }> {
  if (!hasDatabase) return { error: "Database is not connected yet." };
  const me = await userId();
  let d: z.infer<typeof squadSchema>;
  try {
    d = squadSchema.parse(JSON.parse(payload));
  } catch (e) {
    return { error: e instanceof z.ZodError ? e.issues[0]?.message ?? "Check the form" : "Check the form" };
  }
  if (teamId) {
    const t = await prisma.team.findUnique({ where: { id: teamId }, select: { ownerId: true } });
    if (!t || t.ownerId !== me) return { error: "Only the team captain can edit this team." };
  }
  let clubId: string | null = null;
  if (d.clubId) {
    const c = await prisma.club.findUnique({ where: { id: d.clubId }, select: CLUB_STAFF_SELECT });
    if (clubHas(c, me, "TOURNAMENTS", "EDIT_CLUB")) clubId = d.clubId;
  }
  // A linked account may only appear once per team
  const seen = new Set<string>();
  for (const p of d.players) {
    if (p.userId) {
      if (seen.has(p.userId)) return { error: `${p.name} is added twice.` };
      seen.add(p.userId);
    }
  }
  const logoUrl = await storeImage(d.logo, "teams");
  // Linked players own their photo: always take it from their profile, never from the captain's form
  const linkedIds = d.players.map((p) => p.userId).filter((x): x is string => !!x);
  const owners = linkedIds.length ? await prisma.user.findMany({ where: { id: { in: linkedIds } }, select: { id: true, name: true, photoUrl: true, image: true } }) : [];
  const ownPhoto = new Map(owners.map((u) => [u.id, u.photoUrl ?? u.image ?? null]));
  // ...and their name: a linked player shows under the name on their own account
  const ownName = new Map(owners.filter((u) => u.name?.trim()).map((u) => [u.id, u.name!.trim()]));
  const typedName = new Map(d.players.map((p) => [p, p.name]));
  const players = await Promise.all(
    d.players.map(async (p) => ({
      ...p,
      name: (p.userId && ownName.get(p.userId)) || p.name,
      photoUrl: p.userId ? ownPhoto.get(p.userId) ?? null : await storeImage(p.photo, "players"),
      // undefined = photo unchanged, keep the saved cut-out
      photoCutUrl: p.userId ? undefined : p.photoCut ? await storeImage(p.photoCut, "players") : p.photo && /^https?:/.test(p.photo) ? undefined : null,
    })),
  );

  let id = teamId;
  if (!id) {
    for (let i = 0; i < 5 && !id; i++) {
      try {
        id = (await prisma.team.create({ data: { code: publicCode("T"), name: d.name, shortName: d.shortName.toUpperCase(), city: d.city || null, primaryColor: d.color, logoUrl, ownerId: me, clubId } })).id;
      } catch {
        /* code collision */
      }
    }
    if (!id) return { error: "Could not create the team, try again." };
  }

  const existing = await prisma.teamPlayer.findMany({ where: { teamId: id }, select: { id: true, userId: true, displayName: true } });
  const before = new Set(existing.map((e) => e.userId).filter(Boolean));
  const keep = new Set(players.filter((p) => p.id).map((p) => p.id!));
  await prisma.$transaction([
    prisma.team.update({ where: { id }, data: { name: d.name, shortName: d.shortName.toUpperCase(), city: d.city || null, primaryColor: d.color, logoUrl, ...(clubId ? { clubId } : {}) } }),
    prisma.teamPlayer.deleteMany({ where: { id: { in: existing.map((e) => e.id).filter((x) => !keep.has(x)) } } }),
    ...players.map((p) =>
      p.id && keep.has(p.id)
        ? prisma.teamPlayer.update({ where: { id: p.id }, data: { displayName: p.name, photoUrl: p.photoUrl, photoCutUrl: p.photoCutUrl, speciality: p.speciality, battingStyle: p.battingStyle, bowlingStyle: p.bowlingStyle, ...(p.userId ? { userId: p.userId } : {}) } })
        : prisma.teamPlayer.create({ data: { teamId: id!, userId: p.userId ?? null, displayName: p.name, photoUrl: p.photoUrl, photoCutUrl: p.photoCutUrl ?? null, speciality: p.speciality, battingStyle: p.battingStyle, bowlingStyle: p.bowlingStyle, inviteToken: secureToken(12) } }),
    ),
  ]);
  revalidatePath(`/squads/${id}`);
  // tell players added by username (not the captain)
  const fresh = players.map((p) => p.userId).filter((u): u is string => !!u && u !== me && !before.has(u));
  notifyAddedToTeam(fresh, d.name, "your new team", `/squads/${id}`);
  // Players the captain just linked by Player ID get the matches they played earlier for this team,
  // under the name typed before (if the row existed) and under their name now
  const oldName = new Map(existing.map((e) => [e.id, e.displayName]));
  for (const p of players) {
    if (!p.userId || before.has(p.userId)) continue;
    const original = d.players.find((x) => x.userId === p.userId);
    const names = new Set([p.name, original ? typedName.get(original) : undefined, p.id ? oldName.get(p.id) : undefined].filter((x): x is string => !!x));
    for (const n of names) await claimPastMatches(p.userId, d.name, n).catch(() => 0);
  }
  return { ok: "Team saved.", id };
}

/** A signed-in player opens the captain's invite link and links their account. */
export async function joinPlayer(token: string): Promise<void> {
  const me = await userId();
  const row = await prisma.teamPlayer.findUnique({ where: { inviteToken: token }, include: { team: { select: { id: true, name: true } } } });
  if (!row) throw new Error("Invite link not valid");
  if (row.userId && row.userId !== me) throw new Error("This spot is already linked to another player");
  const already = await prisma.teamPlayer.findFirst({ where: { teamId: row.teamId, userId: me } });
  if (already && already.id !== row.id) {
    await prisma.teamPlayer.delete({ where: { id: row.id } });
  } else {
    const u = await prisma.user.findUnique({ where: { id: me }, select: { name: true, photoUrl: true, image: true, playingRole: true, battingStyle: true, bowlingStyle: true } });
    await prisma.teamPlayer.update({
      where: { id: row.id },
      data: {
        userId: me,
        ...(u?.name?.trim() ? { displayName: u.name.trim() } : {}),
        ...(u?.photoUrl || u?.image ? { photoUrl: u.photoUrl ?? u.image } : {}),
        ...(u?.playingRole ? { speciality: u.playingRole } : {}),
        ...(u?.battingStyle ? { battingStyle: u.battingStyle } : {}),
        ...(u?.bowlingStyle ? { bowlingStyle: u.bowlingStyle } : {}),
      },
    });
  }
  await ensurePlayerCode(me);
  // Matches this player played before joining (scored under the name the captain typed) become theirs
  await claimPastMatches(me, row.team.name, row.displayName).catch(() => 0);
  redirect(`/squads/${row.team.id}`);
}

// ── Tournament admin: enroll a team by its Team ID ─────────────────────────

export async function enrollTeamByCode(tournamentId: string, _: ActionResult, form: FormData): Promise<ActionResult> {
  if (!hasDatabase) return { error: "Database is not connected yet." };
  const me = await userId();
  const t = await prisma.tournament.findUnique({ where: { id: tournamentId }, include: { _count: { select: { teams: true } } } });
  if (!t || !(await isTournamentAdmin(me, t.id))) return { error: "Only the tournament admin can add teams." };
  const code = normaliseCode(String(form.get("code") ?? ""), "T");
  if (!code) return { error: "Team IDs start with T-, for example T-ABC123." };
  const team = await prisma.team.findUnique({ where: { code }, include: { players: { orderBy: { joinedAt: "asc" } } } });
  if (!team) return { error: `No team found with ID ${code}.` };
  const dup = await prisma.tournamentTeam.findFirst({ where: { tournamentId, OR: [{ teamId: team.id }, { name: team.name }] } });
  if (dup) return { error: `${team.name} is already in this tournament.` };

  await prisma.tournamentTeam.create({
    data: {
      tournamentId,
      teamId: team.id,
      name: team.name,
      shortName: team.shortName,
      primaryColor: team.primaryColor,
      logoUrl: team.logoUrl,
      captainId: team.ownerId,
      captainClaimedAt: new Date(),
      captainInviteToken: secureToken(18),
      squadJoinToken: secureToken(12),
      seed: t._count.teams + 1,
      registrationStatus: "APPROVED",
      reviewedAt: new Date(),
      squad: {
        create: team.players.map((p) => ({
          userId: p.userId,
          displayName: p.displayName,
          photoUrl: p.photoUrl,
          speciality: p.speciality,
          battingStyle: p.battingStyle,
          bowlingStyle: p.bowlingStyle,
          role: p.userId && p.userId === team.ownerId ? "TEAM_CAPTAIN" : "PLAYER",
          isGuest: !p.userId,
        })),
      },
    },
  });
  revalidatePath(`/leagues/${tournamentId}`);
  return { ok: `${team.name} added with ${team.players.length} players.` };
}

// ── Account deletion (Play policy: users can delete their account in-app) ──

export async function deleteAccount(_: ActionResult, form: FormData): Promise<ActionResult> {
  if (!hasDatabase) return { error: "Database is not connected yet." };
  const me = await userId();
  if (String(form.get("confirm") ?? "").trim().toUpperCase() !== "DELETE") return { error: "Type DELETE to confirm." };
  // Tournaments you organise and teams you own are removed with the account; teams you only
  // played for keep your name as an unlinked player.
  await prisma.$transaction([
    prisma.teamPlayer.updateMany({ where: { userId: me }, data: { userId: null } }),
    prisma.teamSquadMember.updateMany({ where: { userId: me }, data: { userId: null } }),
    prisma.clubMember.updateMany({ where: { userId: me }, data: { userId: null } }),
    prisma.user.delete({ where: { id: me } }),
  ]);
  const { signOut } = await import("@/auth");
  await signOut({ redirectTo: "/?deleted=1" });
  return undefined;
}

// ── Poster cut-outs (made on the phone, saved so posters are instant next time) ──

/** Save the no-background copy of your own current photo. */
export async function saveMyCutout(src: string, dataUrl: string): Promise<void> {
  if (!hasDatabase) return;
  const id = await userId();
  const u = await prisma.user.findUnique({ where: { id }, select: { photoUrl: true, image: true } });
  if (!u || (u.photoUrl ?? u.image) !== src || !/^data:image\/(png|webp);base64,/.test(dataUrl)) return;
  const url = await storeImage(dataUrl, "players");
  if (url) await prisma.user.update({ where: { id }, data: { photoCutUrl: url } });
}

/** Captain / admin: save cut-outs for players without an account (only for the photo they still have). */
export async function saveRowCutouts(kind: "club" | "event", teamId: string, items: { rowId: string; src: string; dataUrl: string }[]): Promise<void> {
  if (!hasDatabase || !items.length) return;
  const me = await userId();
  const list = items.slice(0, 40).filter((i) => /^data:image\/(png|webp);base64,/.test(i.dataUrl));
  if (kind === "club") {
    const t = await prisma.team.findUnique({ where: { id: teamId }, select: { ownerId: true } });
    if (t?.ownerId !== me) return;
    for (const i of list) {
      const row = await prisma.teamPlayer.findFirst({ where: { id: i.rowId, teamId, userId: null }, select: { photoUrl: true } });
      if (!row || row.photoUrl !== i.src) continue;
      const url = await storeImage(i.dataUrl, "players");
      if (url) await prisma.teamPlayer.update({ where: { id: i.rowId }, data: { photoCutUrl: url } });
    }
  } else {
    const t = await prisma.tournamentTeam.findUnique({ where: { id: teamId }, select: { captainId: true, tournament: { select: { organizerId: true, club: { select: CLUB_STAFF_SELECT } } } } });
    if (!t || (!(await leadsTeam(me, { id: teamId, captainId: t.captainId })) && !adminOf(me, { organizerId: t.tournament.organizerId, club: t.tournament.club ?? undefined }))) return;
    for (const i of list) {
      const row = await prisma.teamSquadMember.findFirst({ where: { id: i.rowId, teamId, userId: null }, select: { photoUrl: true } });
      if (!row || row.photoUrl !== i.src) continue;
      const url = await storeImage(i.dataUrl, "players");
      if (url) await prisma.teamSquadMember.update({ where: { id: i.rowId }, data: { photoCutUrl: url } });
    }
  }
}
