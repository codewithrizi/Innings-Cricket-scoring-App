"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { AuthError } from "next-auth";
import { z } from "zod";
import { auth, hashPassword, signIn, signOut } from "@/auth";
import { prisma, hasDatabase } from "@/lib/prisma";
import { normalizePhone, secureToken, slugify } from "@/lib/tokens";
import { cleanUsername, usernameError } from "@/lib/username";
import { assignGroups, computePointsTable, knockoutBracket, playoffSeeds, roundRobin } from "@/lib/points-table";

export type ActionState = { error?: string; ok?: string } | undefined;

function requireDb() {
  if (!hasDatabase) throw new Error("Database is not connected yet. Add DATABASE_URL in Vercel → Settings → Environment Variables.");
}

async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  return session.user;
}

// ── Auth ─────────────────────────────────────────────────────────────────────

const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(60),
  username: z.string().trim().min(1, "Choose a username"),
  phone: z.string().trim().min(7, "Enter a valid phone number"),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
  next: z.string().optional(),
});

export async function registerWithPhone(_: ActionState, form: FormData): Promise<ActionState> {
  if (!hasDatabase) return { error: "Sign-up is unavailable until the database is connected." };
  const parsed = registerSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const phone = normalizePhone(parsed.data.phone);
  if (!phone) return { error: "Enter a valid phone number, e.g. 03001234567" };
  const username = cleanUsername(parsed.data.username);
  const bad = usernameError(username);
  if (bad) return { error: bad };
  const exists = await prisma.user.findUnique({ where: { phone } });
  if (exists) return { error: "This phone number is already registered. Please sign in." };
  const taken = await prisma.user.findUnique({ where: { playerCode: username }, select: { id: true } });
  if (taken) return { error: `@${username} is already taken. Try another username.` };
  try {
    await prisma.user.create({ data: { name: parsed.data.name, playerCode: username, phone, passwordHash: await hashPassword(parsed.data.password) } });
  } catch {
    return { error: `@${username} was just taken. Try another username.` };
  }
  const next = safeNext(parsed.data.next);
  try {
    await signIn("phone", { phone, password: parsed.data.password, redirectTo: next === "/" ? "/account/profile?welcome=1" : next });
  } catch (e) {
    if (e instanceof AuthError) return { error: "Account created — please sign in." };
    throw e;
  }
  return undefined;
}

export async function loginWithPhone(_: ActionState, form: FormData): Promise<ActionState> {
  if (!hasDatabase) return { error: "Sign-in is unavailable until the database is connected." };
  const phone = String(form.get("phone") ?? "");
  const password = String(form.get("password") ?? "");
  try {
    await signIn("phone", { phone, password, redirectTo: safeNext(String(form.get("next") ?? "")) });
  } catch (e) {
    if (e instanceof AuthError) return { error: "Incorrect phone number or password." };
    throw e;
  }
  return undefined;
}

export async function loginWithGoogle(form: FormData) {
  await signIn("google", { redirectTo: safeNext(String(form.get("next") ?? "")) });
}

export async function logout() {
  await signOut({ redirectTo: "/" });
}

function safeNext(next?: string | null): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

// ── Tournaments ──────────────────────────────────────────────────────────────

const tournamentSchema = z.object({
  title: z.string().trim().min(3).max(80),
  city: z.string().trim().min(2).max(60),
  venue: z.string().trim().max(80).optional(),
  ballType: z.enum(["TENNIS", "TAPE", "HARD_TENNIS", "LEATHER", "RUBBER", "PUFF"]),
  format: z.enum(["FRIENDLY_SERIES", "SINGLE_ROUND_ROBIN", "DOUBLE_ROUND_ROBIN", "KNOCKOUT", "GROUP_STAGE_KNOCKOUT"]),
  matchFormat: z.enum(["T10", "T20", "ODI", "CUSTOM"]),
  oversPerInnings: z.coerce.number().int().min(1).max(50),
  maxOversPerBowler: z.coerce.number().int().min(0).max(50),
  playersPerSide: z.coerce.number().int().min(2).max(15),
  powerplayOvers: z.coerce.number().int().min(0).max(20),
  groupCount: z.coerce.number().int().min(1).max(8),
  teamsAdvancingPerGroup: z.coerce.number().int().min(1).max(8),
  wideRuns: z.coerce.number().int().min(0).max(5),
  noBallRuns: z.coerce.number().int().min(0).max(5),
  minusRunsPerWicket: z.coerce.number().int().min(0).max(10),
  directBoundaryRuns: z.coerce.number().int().min(0).max(6).optional(),
});

export async function createTournament(_: ActionState, form: FormData): Promise<ActionState> {
  requireDb();
  const user = await requireUser();
  const raw = Object.fromEntries(form);
  const parsed = tournamentSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`)[0] };
  const d = parsed.data;
  const overs = d.matchFormat === "T10" ? 10 : d.matchFormat === "T20" ? 20 : d.matchFormat === "ODI" ? 50 : d.oversPerInnings;
  const slug = `${slugify(d.title)}-${secureToken(3).toLowerCase()}`;
  const groupNames = d.format === "GROUP_STAGE_KNOCKOUT" ? Array.from({ length: d.groupCount }, (_, i) => `Pool ${String.fromCharCode(65 + i)}`) : [];

  const t = await prisma.tournament.create({
    data: {
      title: d.title,
      slug,
      city: d.city,
      venue: d.venue || null,
      ballType: d.ballType,
      format: d.format,
      matchFormat: d.matchFormat,
      status: "REGISTRATION",
      oversPerInnings: overs,
      maxOversPerBowler: d.maxOversPerBowler || null,
      playersPerSide: d.playersPerSide,
      powerplayOvers: Math.min(d.powerplayOvers, overs),
      groupCount: groupNames.length || 1,
      teamsAdvancingPerGroup: d.teamsAdvancingPerGroup,
      extrasConfig: { wideRuns: d.wideRuns, noBallRuns: d.noBallRuns, wideReball: true, noBallReball: true, freeHitOnNoBall: form.get("freeHit") === "on", byesAllowed: true, legByesAllowed: true },
      localRules: {
        boxCricket: form.get("boxCricket") === "on" ? { directBoundaryRuns: d.directBoundaryRuns ?? 2 } : null,
        netCatchOut: form.get("netCatch") === "on",
        minusRunsPerWicket: d.minusRunsPerWicket,
        retireAtRuns: null,
      },
      organizerId: user.id,
      clubId: await ownedClubId(String(raw.clubId ?? ""), user.id),
      groups: groupNames.length ? { create: groupNames.map((name, order) => ({ name, order })) } : undefined,
    },
  });
  await prisma.user.update({ where: { id: user.id }, data: { role: "ORGANIZER" } }).catch(() => undefined);
  redirect(`/leagues/${t.id}`);
}

export async function addTeam(tournamentId: string, _: ActionState, form: FormData): Promise<ActionState> {
  requireDb();
  const user = await requireUser();
  const t = await prisma.tournament.findUnique({ where: { id: tournamentId }, include: { _count: { select: { teams: true } } } });
  if (!t || t.organizerId !== user.id) return { error: "Only the tournament head can add teams." };
  const name = String(form.get("name") ?? "").trim();
  if (name.length < 2) return { error: "Enter a team name" };
  const shortName = (String(form.get("shortName") ?? "").trim() || name.split(/\s+/).map((w) => w[0]).join("").slice(0, 3)).toUpperCase().slice(0, 4);
  try {
    await prisma.tournamentTeam.create({
      data: {
        tournamentId,
        name,
        shortName,
        primaryColor: String(form.get("color") ?? "#10B981"),
        captainInviteToken: secureToken(18),
        squadJoinToken: secureToken(12),
        seed: t._count.teams + 1,
      },
    });
  } catch {
    return { error: "A team with that name already exists in this tournament." };
  }
  revalidatePath(`/leagues/${tournamentId}`);
  return { ok: `${name} added` };
}

/** Builds the fixture list for the tournament's format (idempotent: only when no matches exist). */
export async function generateFixtures(tournamentId: string): Promise<void> {
  requireDb();
  const user = await requireUser();
  const t = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: { teams: { where: { registrationStatus: "APPROVED" }, orderBy: { seed: "asc" } }, groups: { orderBy: { order: "asc" } }, matches: { select: { id: true } } },
  });
  if (!t || t.organizerId !== user.id) throw new Error("Not allowed");
  if (t.matches.length > 0 || t.teams.length < 2) return;

  const base = { tournamentId, oversPerInnings: t.oversPerInnings, ballsPerOver: t.ballsPerOver, maxOversPerBowler: t.maxOversPerBowler, playersPerSide: t.playersPerSide, matchFormat: t.matchFormat };
  let n = 1;

  if (t.format === "SINGLE_ROUND_ROBIN" || t.format === "DOUBLE_ROUND_ROBIN" || t.format === "FRIENDLY_SERIES") {
    const fx = roundRobin(t.teams.map((x) => x.id), t.format === "DOUBLE_ROUND_ROBIN");
    await prisma.match.createMany({ data: fx.map((f) => ({ ...base, stage: t.format === "FRIENDLY_SERIES" ? "FRIENDLY" : "LEAGUE", matchNumber: n++, homeTeamId: f.homeTeamId, awayTeamId: f.awayTeamId })) });
  } else if (t.format === "GROUP_STAGE_KNOCKOUT") {
    // Respect the admin's pool choices; teams without a pool are spread with snake seeding.
    const pools: (typeof t.teams)[] = t.groups.map((g) => t.teams.filter((x) => x.groupId === g.id));
    const unassigned = t.teams.filter((x) => !x.groupId || !t.groups.some((g) => g.id === x.groupId));
    assignGroups(unassigned, Math.max(1, t.groups.length)).forEach((extra, i) => pools[i]?.push(...extra));
    for (let gi = 0; gi < pools.length; gi++) {
      const g = t.groups[gi];
      if (!g) continue;
      await prisma.tournamentTeam.updateMany({ where: { id: { in: pools[gi].map((x) => x.id) } }, data: { groupId: g.id } });
      const fx = roundRobin(pools[gi].map((x) => x.id));
      await prisma.match.createMany({ data: fx.map((f) => ({ ...base, stage: "GROUP", groupId: g.id, matchNumber: n++, homeTeamId: f.homeTeamId, awayTeamId: f.awayTeamId })) });
    }
    // Empty playoff bracket shell — filled from standings once the group stage completes.
    const qualifiers = t.groups.length * t.teamsAdvancingPerGroup;
    if (qualifiers >= 2) await createBracket(base, Array.from({ length: qualifiers }, () => null), n);
  } else if (t.format === "KNOCKOUT") {
    await createBracket(base, t.teams.map((x) => x.id), n);
  }

  await prisma.tournament.update({ where: { id: tournamentId }, data: { status: "ONGOING" } });
  revalidatePath(`/leagues/${tournamentId}`);
}

async function createBracket(
  base: { tournamentId: string; oversPerInnings: number; ballsPerOver: number; maxOversPerBowler: number | null; playersPerSide: number; matchFormat: "T10" | "T20" | "ODI" | "CUSTOM" },
  seeds: (string | null)[],
  startNumber: number,
) {
  const placeholderIds = seeds.map((s, i) => s ?? `__seed_${i}`);
  const slots = knockoutBracket(placeholderIds);
  const real = (id: string | null) => (id && !id.startsWith("__seed_") ? id : null);
  // Create from the final backwards so nextMatchId can be linked.
  const created = new Map<string, string>();
  let n = startNumber + slots.length - 1;
  for (const s of [...slots].reverse()) {
    const m = await prisma.match.create({
      data: {
        ...base,
        stage: s.stage,
        bracketSlot: s.slot,
        matchNumber: n--,
        homeTeamId: real(s.homeTeamId),
        awayTeamId: real(s.awayTeamId),
        nextMatchId: s.next ? created.get(s.next.slot) ?? null : null,
        nextMatchSlot: s.next?.side ?? null,
      },
    });
    created.set(s.slot, m.id);
  }
}

// ── Captain & squad links ────────────────────────────────────────────────────

export async function claimTeam(token: string): Promise<void> {
  requireDb();
  const user = await requireUser();
  const team = await prisma.tournamentTeam.findUnique({ where: { captainInviteToken: token } });
  if (!team) throw new Error("Invalid invite link");
  if (team.captainId && team.captainId !== user.id) throw new Error("This team already has a captain");
  await prisma.tournamentTeam.update({
    where: { id: team.id },
    data: { captainId: user.id, captainClaimedAt: team.captainClaimedAt ?? new Date(), registrationStatus: team.registrationStatus === "INVITED" ? "DRAFT" : team.registrationStatus },
  });
  redirect(`/teams/${team.id}/register`);
}

export async function joinSquad(token: string): Promise<void> {
  requireDb();
  const user = await requireUser();
  const team = await prisma.tournamentTeam.findUnique({ where: { squadJoinToken: token } });
  if (!team || !team.squadJoinOpen) throw new Error("This squad link is closed");
  await prisma.teamSquadMember.upsert({
    where: { teamId_userId: { teamId: team.id, userId: user.id } },
    create: { teamId: team.id, userId: user.id, displayName: user.name ?? "Player" },
    update: { isActive: true },
  });
  redirect(`/teams/${team.id}`);
}

export async function addGuestPlayer(teamId: string, _: ActionState, form: FormData): Promise<ActionState> {
  requireDb();
  const user = await requireUser();
  const team = await prisma.tournamentTeam.findUnique({ where: { id: teamId }, include: { tournament: { select: { organizerId: true } } } });
  if (!team || (team.captainId !== user.id && team.tournament.organizerId !== user.id)) return { error: "Only the captain can add players." };
  const name = String(form.get("name") ?? "").trim();
  if (name.length < 2) return { error: "Enter the player's name" };
  const phoneRaw = String(form.get("phone") ?? "").trim();
  const phone = phoneRaw ? normalizePhone(phoneRaw) : null;
  const speciality = String(form.get("speciality") ?? "ALL_ROUNDER") as "BATTER" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER";
  await prisma.teamSquadMember.create({ data: { teamId, displayName: name, phone, isGuest: true, speciality } });
  revalidatePath(`/teams/${teamId}`);
  return { ok: `${name} added to the squad` };
}

export async function toggleSquadLink(teamId: string): Promise<void> {
  requireDb();
  const user = await requireUser();
  const team = await prisma.tournamentTeam.findUnique({ where: { id: teamId } });
  if (!team || team.captainId !== user.id) throw new Error("Not allowed");
  await prisma.tournamentTeam.update({ where: { id: teamId }, data: { squadJoinOpen: !team.squadJoinOpen } });
  revalidatePath(`/teams/${teamId}`);
}

/** After the group stage: seed qualifiers (cross-over) into the first knockout round. */
export async function fillPlayoffs(tournamentId: string): Promise<void> {
  requireDb();
  const user = await requireUser();
  const t = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: {
      groups: { orderBy: { order: "asc" } },
      teams: { where: { registrationStatus: "APPROVED" } },
      matches: { include: { innings: { orderBy: { number: "asc" } } } },
    },
  });
  if (!t || t.organizerId !== user.id || t.format !== "GROUP_STAGE_KNOCKOUT") return;
  const done = t.matches.filter((m) => m.stage === "GROUP" && m.status === "COMPLETED" && m.resultType && m.homeTeamId && m.awayTeamId);
  const pts = { win: t.pointsForWin, tie: t.pointsForTie, noResult: t.pointsForNoResult, loss: t.pointsForLoss };
  const standings = t.groups.map((g) => {
    const teams = t.teams.filter((x) => x.groupId === g.id);
    const ids = new Set(teams.map((x) => x.id));
    return computePointsTable(
      teams,
      done.filter((m) => ids.has(m.homeTeamId!)).map((m) => ({
        id: m.id,
        homeTeamId: m.homeTeamId!,
        awayTeamId: m.awayTeamId!,
        resultType: m.resultType!,
        winnerTeamId: m.winnerTeamId,
        oversPerInnings: m.oversPerInnings,
        ballsPerOver: m.ballsPerOver,
        innings: m.innings.map((i) => ({ teamId: i.battingTeamId, runs: i.runs, legalBalls: i.legalBalls, allOut: i.allOut })),
      })),
      pts,
    );
  });
  const seeds = playoffSeeds(standings, t.teamsAdvancingPerGroup);
  const slots = knockoutBracket(seeds);
  const firstStage = slots[0]?.stage;
  for (const sl of slots.filter((x) => x.stage === firstStage)) {
    await prisma.match.updateMany({ where: { tournamentId, bracketSlot: sl.slot }, data: { homeTeamId: sl.homeTeamId, awayTeamId: sl.awayTeamId } });
  }
  revalidatePath(`/leagues/${tournamentId}`);
}

async function ownedClubId(clubId: string, userId: string): Promise<string | null> {
  if (!clubId) return null;
  const c = await prisma.club.findUnique({ where: { id: clubId }, select: { ownerId: true } });
  return c?.ownerId === userId ? clubId : null;
}
