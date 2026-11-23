"use server";

import { planBreakdown, readPlan, type RoundPlan } from "@/lib/rounds";
import { bilateralFixtures, SERIES_TEAMS, type SeriesType } from "@/lib/series";
import { CLUB_STAFF_SELECT, clubHas } from "@/lib/club-roles";
import { isTournamentAdmin } from "@/lib/tournament-admin";
import { advanceRound, createIplPlayoffs, relinkPlayoffs, seedPlayoffs } from "@/lib/playoffs";
import { leadsTeam } from "@/lib/team-leaders";

import { redirect } from "next/navigation";
import { claimPastMatches } from "@/lib/claim-history";
import { revalidatePath } from "next/cache";
import { notifyUsers } from "@/lib/notify";
import { AuthError } from "next-auth";
import { z } from "zod";
import { auth, hashPassword, signIn, signOut } from "@/auth";
import { prisma, hasDatabase } from "@/lib/prisma";
import { normalizePhone, secureToken, slugify } from "@/lib/tokens";
import { cleanUsername, usernameError } from "@/lib/username";
import { assignGroups, knockoutBracket, roundRobin } from "@/lib/points-table";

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
    await signIn("phone", { phone, password: parsed.data.password, redirectTo: next === "/" ? "/account/profile?welcome=1" : `/account/profile?welcome=1&next=${encodeURIComponent(next)}` });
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
  teamCount: z.coerce.number().int().min(2).max(64).optional(),
  playoffStyle: z.enum(["BRACKET", "IPL", "MANUAL"]).optional().default("BRACKET"),
  teamsAdvancingPerGroup: z.coerce.number().int().min(1).max(8),
  wideRuns: z.coerce.number().int().min(0).max(5),
  noBallRuns: z.coerce.number().int().min(0).max(5),
  minusRunsPerWicket: z.coerce.number().int().min(0).max(10),
  directBoundaryRuns: z.coerce.number().int().min(0).max(6).optional(),
  seriesType: z.enum(["", "BILATERAL", "TRI", "QUAD"]).optional().default(""),
  seriesLength: z.coerce.number().int().min(1).max(7).optional(),
  roundsPlan: z.string().max(400).optional().default(""),
});

export async function createTournament(_: ActionState, form: FormData): Promise<ActionState> {
  requireDb();
  const user = await requireUser();
  const raw = Object.fromEntries(form);
  // Blank optional fields (e.g. series length on a normal tournament) mean "not set", not 0
  const clean = Object.fromEntries(Object.entries(raw).filter(([, v]) => v !== ""));
  const parsed = tournamentSchema.safeParse(clean);
  if (!parsed.success) return { error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`)[0] };
  const d = parsed.data;
  const clubId = await ownedClubId(String(raw.clubId ?? ""), user.id);
  if (!clubId) return { error: "Choose your club first. Tournaments are created in a club's name." };
  const series = d.seriesType || null;
  let plan: RoundPlan[] | null = null;
  if (d.format === "GROUP_STAGE_KNOCKOUT" && d.roundsPlan) {
    try {
      plan = readPlan(JSON.parse(d.roundsPlan));
    } catch {
      plan = null;
    }
    if (plan) {
      const b = planBreakdown(d.teamCount ?? 0, plan);
      if (b.error) return { error: b.error };
      d.groupCount = plan[0].pools;
      d.teamsAdvancingPerGroup = plan[0].advance;
    }
  }
  if (series === "BILATERAL" && !(d.seriesLength && [3, 5, 7].includes(d.seriesLength))) return { error: "Pick best of 3, 5 or 7." };
  const overs = d.matchFormat === "T10" ? 10 : d.matchFormat === "T20" ? 20 : d.matchFormat === "ODI" ? 50 : d.oversPerInnings;
  const slug = `${slugify(d.title)}-${secureToken(3).toLowerCase()}`;
  const groupNames =
    d.format === "GROUP_STAGE_KNOCKOUT" ? (d.groupCount <= 1 ? ["League"] : Array.from({ length: d.groupCount }, (_, i) => `Pool ${String.fromCharCode(65 + i)}`)) : [];

  // Teams typed on the form (blank rows skipped, duplicates dropped)
  const names = form.getAll("teamName").map((v) => String(v).trim().slice(0, 60));
  const poolPicks = form.getAll("teamPool").map((v) => String(v));
  const seen = new Set<string>();
  const teams = names
    .map((name, i) => ({ name, pick: poolPicks[i] === "" || poolPicks[i] === undefined ? null : Number(poolPicks[i]) }))
    .filter((t) => t.name.length >= 2 && !seen.has(t.name.toLowerCase()) && seen.add(t.name.toLowerCase()));

  const t = await prisma.tournament.create({
    data: {
      title: d.title,
      slug,
      city: d.city,
      venue: d.venue || null,
      ballType: d.ballType,
      format: d.format,
      matchFormat: d.matchFormat,
      // Draft until the organiser publishes it: only they and club staff see it
      status: "DRAFT",
      targetTeams: d.teamCount ?? null,
      oversPerInnings: overs,
      maxOversPerBowler: d.maxOversPerBowler || null,
      playersPerSide: d.playersPerSide,
      powerplayOvers: Math.min(d.powerplayOvers, overs),
      groupCount: groupNames.length || 1,
      teamsAdvancingPerGroup: d.teamsAdvancingPerGroup,
      playoffStyle: d.playoffStyle,
      seriesType: series,
      ...(plan ? { roundsPlan: plan as unknown as object } : {}),
      seriesLength: series === "BILATERAL" ? d.seriesLength : null,
      extrasConfig: { wideRuns: d.wideRuns, noBallRuns: d.noBallRuns, wideReball: true, noBallReball: true, freeHitOnNoBall: form.get("freeHit") === "on", byesAllowed: true, legByesAllowed: true },
      localRules: {
        boxCricket: form.get("boxCricket") === "on" ? { directBoundaryRuns: d.directBoundaryRuns ?? 2 } : null,
        netCatchOut: form.get("netCatch") === "on",
        minusRunsPerWicket: d.minusRunsPerWicket,
        retireAtRuns: null,
      },
      organizerId: user.id,
      clubId,
      groups: groupNames.length ? { create: groupNames.map((name, order) => ({ name, order })) } : undefined,
    },
    include: { groups: { orderBy: { order: "asc" } } },
  });

  if (teams.length) {
    // Pools: manual picks first, everyone else spread evenly at random (snake seeding over a shuffle)
    const groups = t.groups;
    const poolOf: (string | null)[] = teams.map(() => null);
    if (groups.length > 0) {
      const manual = String(raw.poolAssign ?? "AUTO") === "MANUAL";
      const load = groups.map(() => 0);
      if (manual) {
        teams.forEach((tm, i) => {
          if (tm.pick !== null && tm.pick >= 0 && tm.pick < groups.length) {
            poolOf[i] = groups[tm.pick].id;
            load[tm.pick]++;
          }
        });
      }
      const rest = teams.map((_, i) => i).filter((i) => poolOf[i] === null);
      for (let k = rest.length - 1; k > 0; k--) {
        const j = Math.floor(Math.random() * (k + 1));
        [rest[k], rest[j]] = [rest[j], rest[k]];
      }
      for (const i of rest) {
        const g = load.indexOf(Math.min(...load));
        poolOf[i] = groups[g].id;
        load[g]++;
      }
    }
    await prisma.tournamentTeam.createMany({
      data: teams.map((tm, i) => ({
        tournamentId: t.id,
        name: tm.name,
        shortName: shortCode(tm.name),
        primaryColor: TEAM_COLORS[i % TEAM_COLORS.length],
        captainInviteToken: secureToken(18),
        squadJoinToken: secureToken(12),
        seed: i + 1,
        groupId: poolOf[i],
        // Added by the admin: ready to play; a captain can still claim it to add players
        registrationStatus: "APPROVED" as const,
        reviewedAt: new Date(),
      })),
    });
  }
  // Never downgrade an app admin
  await prisma.user.updateMany({ where: { id: user.id, role: "USER" }, data: { role: "ORGANIZER" } }).catch(() => undefined);
  redirect(`/leagues/${t.id}?tab=manage#teams`);
}

export async function addTeam(tournamentId: string, _: ActionState, form: FormData): Promise<ActionState> {
  requireDb();
  const user = await requireUser();
  const t = await prisma.tournament.findUnique({ where: { id: tournamentId }, include: { _count: { select: { teams: true } } } });
  if (!t || !(await isTournamentAdmin(user.id, t.id))) return { error: "Only the tournament admin can add teams." };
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

/** Publish a draft tournament / series: everyone can see it and teams can register. */
export async function publishTournament(tournamentId: string): Promise<void> {
  requireDb();
  const user = await requireUser();
  if (!(await isTournamentAdmin(user.id, tournamentId))) return;
  const r = await prisma.tournament.updateMany({ where: { id: tournamentId, status: "DRAFT" }, data: { status: "REGISTRATION" } });
  if (r.count) {
    const t = await prisma.tournament.findUnique({ where: { id: tournamentId }, select: { title: true, seriesType: true, clubId: true, club: { select: { name: true } } } });
    if (t?.clubId) {
      const fans = await prisma.clubFollow.findMany({ where: { clubId: t.clubId }, select: { userId: true } });
      notifyUsers(fans.map((f) => f.userId), { title: `🏆 New ${t.seriesType ? "series" : "tournament"}: ${t.title}`, body: `${t.club?.name ?? "Your club"} ne announce kar diya! Teams, fixtures aur format dekho.`, url: `/leagues/${tournamentId}` });
    }
  }
  revalidatePath(`/leagues/${tournamentId}`);
  revalidatePath("/leagues");
}

/** Builds the fixture list for the tournament's format (idempotent: only when no matches exist). */
export async function generateFixtures(tournamentId: string): Promise<void> {
  requireDb();
  const user = await requireUser();
  const t = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: { teams: { where: { registrationStatus: "APPROVED" }, orderBy: { seed: "asc" } }, groups: { orderBy: { order: "asc" } }, matches: { select: { id: true } } },
  });
  if (!t || !(await isTournamentAdmin(user.id, t.id))) throw new Error("Not allowed");
  if (t.matches.length > 0 || t.teams.length < 2) return;

  const base = { tournamentId, oversPerInnings: t.oversPerInnings, ballsPerOver: t.ballsPerOver, maxOversPerBowler: t.maxOversPerBowler, playersPerSide: t.playersPerSide, matchFormat: t.matchFormat };
  let n = 1;

  const need = t.seriesType ? SERIES_TEAMS[t.seriesType as SeriesType] : 0;
  if (need && t.teams.length !== need) return;

  if (t.seriesType === "BILATERAL") {
    const fx = bilateralFixtures(t.teams[0].id, t.teams[1].id, t.seriesLength ?? 3);
    await prisma.match.createMany({ data: fx.map((f) => ({ ...base, stage: "FRIENDLY", matchNumber: n++, homeTeamId: f.homeTeamId, awayTeamId: f.awayTeamId })) });
  } else if (t.format === "SINGLE_ROUND_ROBIN" || t.format === "DOUBLE_ROUND_ROBIN" || t.format === "FRIENDLY_SERIES") {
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
      // Tri / quad series: every team meets every other team twice (ICC tri-series), then the final.
      const fx = roundRobin(pools[gi].map((x) => x.id), t.seriesType === "TRI" || t.seriesType === "QUAD");
      await prisma.match.createMany({ data: fx.map((f) => ({ ...base, stage: "GROUP", groupId: g.id, matchNumber: n++, homeTeamId: f.homeTeamId, awayTeamId: f.awayTeamId })) });
    }
    // Empty playoff bracket shell — filled from standings once the group stage completes.
    const plan = readPlan(t.roundsPlan);
    const qualifiers = plan ? plan[plan.length - 1].pools * plan[plan.length - 1].advance : t.groups.length * t.teamsAdvancingPerGroup;
    if (t.playoffStyle === "IPL" && qualifiers === 4) await createIplPlayoffs(base, n);
    else if (t.playoffStyle !== "MANUAL" && qualifiers >= 2) await createBracket(base, Array.from({ length: qualifiers }, () => null), n);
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
  const me = await prisma.user.findUnique({ where: { id: user.id }, select: { name: true, photoUrl: true, image: true, playingRole: true, battingStyle: true, bowlingStyle: true } });
  // Role, batting and bowling come from the player's own profile
  const fromProfile = {
    ...(me?.playingRole ? { speciality: me.playingRole } : {}),
    ...(me?.battingStyle ? { battingStyle: me.battingStyle } : {}),
    ...(me?.bowlingStyle ? { bowlingStyle: me.bowlingStyle } : {}),
    ...(me?.photoUrl || me?.image ? { photoUrl: me.photoUrl ?? me.image } : {}),
  };
  await prisma.teamSquadMember.upsert({
    where: { teamId_userId: { teamId: team.id, userId: user.id } },
    create: { teamId: team.id, userId: user.id, displayName: me?.name ?? user.name ?? "Player", ...fromProfile },
    update: { isActive: true, ...fromProfile },
  });
  if (me?.name) await claimPastMatches(user.id, team.name, me.name).catch(() => 0);
  redirect(`/teams/${team.id}`);
}

/** A player opens their personal squad link: claim the spot the captain typed in for them. */
export async function claimSquadSpot(token: string): Promise<void> {
  requireDb();
  const user = await requireUser();
  const spot = await prisma.teamSquadMember.findUnique({ where: { inviteToken: token }, select: { id: true, teamId: true, userId: true, role: true, displayName: true, team: { select: { name: true } } } });
  if (!spot) throw new Error("This player link is not valid any more. Ask your captain for a new one.");
  if (spot.userId && spot.userId !== user.id) throw new Error("Someone has already joined with this link.");
  const me = await prisma.user.findUnique({ where: { id: user.id }, select: { name: true, photoUrl: true, image: true, playingRole: true, battingStyle: true, bowlingStyle: true } });
  const fromProfile = {
    ...(me?.playingRole ? { speciality: me.playingRole } : {}),
    ...(me?.battingStyle ? { battingStyle: me.battingStyle } : {}),
    ...(me?.bowlingStyle ? { bowlingStyle: me.bowlingStyle } : {}),
    ...(me?.photoUrl || me?.image ? { photoUrl: me.photoUrl ?? me.image } : {}),
  };
  const existing = await prisma.teamSquadMember.findFirst({ where: { teamId: spot.teamId, userId: user.id, NOT: { id: spot.id } }, select: { id: true } });
  await prisma.$transaction([
    // Already in the squad through the team link: drop the duplicate entry
    ...(existing ? [prisma.teamSquadMember.delete({ where: { id: existing.id } })] : []),
    prisma.teamSquadMember.update({ where: { id: spot.id }, data: { userId: user.id, isGuest: false, isActive: true, inviteToken: null, ...(me?.name ? { displayName: me.name } : {}), ...fromProfile } }),
  ]);
  // Matches played before joining (under the name the captain typed) become this player's
  await claimPastMatches(user.id, spot.team.name, spot.displayName).catch(() => 0);
  revalidatePath(`/teams/${spot.teamId}`);
  redirect(`/teams/${spot.teamId}`);
}

export async function addGuestPlayer(teamId: string, _: ActionState, form: FormData): Promise<ActionState> {
  requireDb();
  const user = await requireUser();
  const team = await prisma.tournamentTeam.findUnique({ where: { id: teamId }, include: { tournament: { select: { organizerId: true } } } });
  if (!team || (!(await leadsTeam(user.id, team)) && !(await isTournamentAdmin(user.id, team.tournamentId)))) return { error: "Only the captain or vice-captain can add players." };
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
  if (!team || !(await leadsTeam(user.id, team))) throw new Error("Not allowed");
  await prisma.tournamentTeam.update({ where: { id: teamId }, data: { squadJoinOpen: !team.squadJoinOpen } });
  revalidatePath(`/teams/${teamId}`);
}

/** After the group stage: seed qualifiers (cross-over) into the first knockout round. */
export async function fillPlayoffs(tournamentId: string): Promise<void> {
  requireDb();
  const user = await requireUser();
  if (!(await isTournamentAdmin(user.id, tournamentId))) return;
  // Next group round first (when the plan has one), otherwise the knockouts
  if (!(await advanceRound(tournamentId))) await seedPlayoffs(tournamentId, { onlyEmpty: false });
  revalidatePath(`/leagues/${tournamentId}`);
}

const TEAM_COLORS = ["#006A4E", "#1A6FE0", "#C81E3A", "#F5B700", "#7C3AED", "#E0479E", "#0E9AA7", "#EA580C", "#16A34A", "#111827"];

function shortCode(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  const s = words.length > 1 ? words.map((w) => w[0]).join("") : name.slice(0, 3);
  return s.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4) || "TM";
}

/** Auto-spread teams over the pools again (before fixtures are made). */
export async function autoAssignPools(tournamentId: string): Promise<void> {
  requireDb();
  const user = await requireUser();
  if (!(await isTournamentAdmin(user.id, tournamentId))) return;
  const t = await prisma.tournament.findUnique({ where: { id: tournamentId }, include: { groups: { orderBy: { order: "asc" } }, teams: { where: { registrationStatus: "APPROVED" } }, _count: { select: { matches: true } } } });
  if (!t || t.groups.length === 0 || t._count.matches > 0) return;
  const ids = t.teams.map((x) => x.id);
  for (let k = ids.length - 1; k > 0; k--) {
    const j = Math.floor(Math.random() * (k + 1));
    [ids[k], ids[j]] = [ids[j], ids[k]];
  }
  const pools = assignGroups(ids, t.groups.length);
  await prisma.$transaction(pools.flatMap((list, gi) => (list.length ? [prisma.tournamentTeam.updateMany({ where: { id: { in: list } }, data: { groupId: t.groups[gi].id } })] : [])));
  revalidatePath(`/leagues/${tournamentId}`);
}

/** Add many teams at once (one name per line). */
export async function addTeamsBulk(tournamentId: string, _: ActionState, form: FormData): Promise<ActionState> {
  requireDb();
  const user = await requireUser();
  if (!(await isTournamentAdmin(user.id, tournamentId))) return { error: "Only the tournament admin can add teams." };
  const t = await prisma.tournament.findUnique({ where: { id: tournamentId }, include: { teams: { select: { name: true } }, _count: { select: { matches: true } } } });
  if (!t) return { error: "Tournament not found" };
  const have = new Set(t.teams.map((x) => x.name.toLowerCase()));
  const lines = String(form.get("names") ?? "").split(/\n|,/).map((x) => x.trim().slice(0, 60)).filter((x) => x.length >= 2);
  const fresh = lines.filter((x) => !have.has(x.toLowerCase()) && have.add(x.toLowerCase()));
  if (fresh.length === 0) return { error: "Type at least one new team name (one per line)." };
  await prisma.tournamentTeam.createMany({
    data: fresh.map((name, i) => ({
      tournamentId,
      name,
      shortName: shortCode(name),
      primaryColor: TEAM_COLORS[(t.teams.length + i) % TEAM_COLORS.length],
      captainInviteToken: secureToken(18),
      squadJoinToken: secureToken(12),
      seed: t.teams.length + i + 1,
      registrationStatus: "APPROVED" as const,
      reviewedAt: new Date(),
    })),
  });
  revalidatePath(`/leagues/${tournamentId}`);
  return { ok: `${fresh.length} team${fresh.length === 1 ? "" : "s"} added. Use Auto pools or pick a pool for each.` };
}

async function ownedClubId(clubId: string, userId: string): Promise<string | null> {
  if (!clubId) return null;
  const c = await prisma.club.findUnique({ where: { id: clubId }, select: CLUB_STAFF_SELECT });
  return clubHas(c, userId, "TOURNAMENTS") ? clubId : null;
}
