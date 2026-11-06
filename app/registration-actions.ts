"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma, hasDatabase } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { isTournamentAdmin } from "@/lib/tournament-admin";
import { notifyUsers } from "@/lib/notify";
import { storeImage } from "@/lib/storage";
import { secureToken } from "@/lib/tokens";
import { PAY_METHODS, registrationState, rupees } from "@/lib/registration";

type Result = { ok?: string; error?: string };

const settingsSchema = z.object({
  open: z.boolean(),
  entryFee: z.number().int().min(0).max(10_000_000).nullable(),
  deadline: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/),
  methods: z
    .array(z.object({ method: z.enum(PAY_METHODS), title: z.string().trim().max(60), account: z.string().trim().max(40), bank: z.string().trim().max(60).optional() }))
    .max(4),
  paymentLink: z.string().trim().max(300),
  prizeInfo: z.string().trim().max(400),
  note: z.string().trim().max(800),
  contactPhone: z.string().trim().max(20),
});

/** Organiser: open/close online registration and set the fee and payment details. */
export async function saveRegistrationSettings(tournamentId: string, payload: string): Promise<Result> {
  try {
    if (!hasDatabase) return { error: "Database is not connected yet." };
    const me = await getSessionUser();
    if (!me || !(await isTournamentAdmin(me.id, tournamentId))) return { error: "Only the tournament admin can change registration." };
    const p = settingsSchema.safeParse(JSON.parse(payload));
    if (!p.success) return { error: p.error.issues[0]?.message ?? "Check the details." };
    const s = p.data;
    const methods = s.methods.filter((m) => m.account || m.method === "Cash");
    if (s.paymentLink && !/^https:\/\//i.test(s.paymentLink)) return { error: "The payment link must start with https://" };
    if (s.open && s.entryFee && !methods.length && !s.paymentLink) return { error: "Add at least one way to pay the entry fee (JazzCash, bank account or a link)." };
    await prisma.tournament.update({
      where: { id: tournamentId },
      data: {
        registrationOpen: s.open,
        entryFee: s.entryFee || null,
        registrationDeadline: s.deadline ? new Date(`${s.deadline}T00:00:00+05:00`) : null,
        paymentMethods: methods,
        paymentLink: s.paymentLink || null,
        prizeInfo: s.prizeInfo || null,
        registrationNote: s.note || null,
        contactPhone: s.contactPhone || null,
      },
    });
    revalidatePath(`/leagues/${tournamentId}`);
    revalidatePath(`/leagues/${tournamentId}/register`);
    return { ok: s.open ? "Saved. Registration is open — share the link with teams." : "Saved. Registration is closed." };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't save." };
  }
}

/** Captain: register one of your teams, with the payment reference or screenshot. */
export async function registerTeam(tournamentId: string, payload: string): Promise<Result> {
  try {
    if (!hasDatabase) return { error: "Database is not connected yet." };
    const me = await getSessionUser();
    if (!me) return { error: "Sign in first." };
    const p = z.object({ teamId: z.string().min(1), paymentRef: z.string().trim().max(60), proof: z.string().nullable(), message: z.string().trim().max(300) }).safeParse(JSON.parse(payload));
    if (!p.success) return { error: "Pick your team." };
    const { teamId, paymentRef, proof, message } = p.data;
    const t = await prisma.tournament.findUnique({ where: { id: tournamentId }, include: { teams: { select: { teamId: true, name: true, registrationStatus: true } } } });
    if (!t) return { error: "Tournament not found." };
    const taken = t.teams.filter((x) => x.registrationStatus === "APPROVED" || x.registrationStatus === "SUBMITTED").length;
    const st = registrationState(t, taken);
    if (!st.open) return { error: st.reason ?? "Registration is closed." };
    const team = await prisma.team.findUnique({ where: { id: teamId }, include: { players: { orderBy: { joinedAt: "asc" } } } });
    if (!team || team.ownerId !== me.id) return { error: "You can only register a team you own." };
    if (t.teams.some((x) => x.teamId === team.id || x.name.toLowerCase() === team.name.toLowerCase())) return { error: `${team.name} is already registered here.` };
    if (team.players.length < 2) return { error: "Add your players to the team first." };
    if (t.entryFee && !paymentRef && !proof) return { error: "Add the transaction ID or a screenshot of the payment." };
    const proofUrl = proof ? await storeImage(proof, "posters") : null;
    const seed = (await prisma.tournamentTeam.count({ where: { tournamentId } })) + 1;
    await prisma.tournamentTeam.create({
      data: {
        tournamentId,
        teamId: team.id,
        name: team.name,
        shortName: team.shortName,
        primaryColor: team.primaryColor,
        logoUrl: team.logoUrl,
        captainId: me.id,
        captainClaimedAt: new Date(),
        captainInviteToken: secureToken(18),
        squadJoinToken: secureToken(12),
        seed,
        registrationStatus: "SUBMITTED",
        submittedAt: new Date(),
        selfRegistered: true,
        reviewNote: message || null,
        paymentStatus: t.entryFee ? (paymentRef || proofUrl ? "CLAIMED" : "NONE") : "WAIVED",
        paymentRef: paymentRef || null,
        paymentProofUrl: proofUrl,
        squad: {
          create: team.players.map((pl) => ({
            userId: pl.userId,
            displayName: pl.displayName,
            photoUrl: pl.photoUrl,
            photoCutUrl: pl.photoCutUrl,
            speciality: pl.speciality,
            battingStyle: pl.battingStyle,
            bowlingStyle: pl.bowlingStyle,
            role: pl.userId && pl.userId === team.ownerId ? "TEAM_CAPTAIN" : "PLAYER",
            isGuest: !pl.userId,
          })),
        },
      },
    });
    notifyUsers([t.organizerId], {
      title: `📝 New team: ${team.name}`,
      body: `${team.name} registered for ${t.title}${t.entryFee ? ` · entry ${rupees(t.entryFee)}${paymentRef ? ` · Txn ${paymentRef}` : proofUrl ? " · screenshot attached" : ""}` : ""}. Approve it in Manage.`,
      url: `/leagues/${tournamentId}?tab=manage`,
    });
    revalidatePath(`/leagues/${tournamentId}`);
    revalidatePath(`/leagues/${tournamentId}/register`);
    return { ok: `${team.name} is registered. The organiser will check the payment and approve your team — you'll get a notification.` };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't register." };
  }
}

/** Organiser: mark the entry fee as received, waived or not paid. */
export async function setPaymentStatus(entryId: string, status: "NONE" | "PAID" | "WAIVED"): Promise<Result> {
  try {
    const me = await getSessionUser();
    const e = await prisma.tournamentTeam.findUnique({ where: { id: entryId }, select: { tournamentId: true, name: true, captainId: true, tournament: { select: { title: true } } } });
    if (!me || !e || !(await isTournamentAdmin(me.id, e.tournamentId))) return { error: "Only the tournament admin can do this." };
    await prisma.tournamentTeam.update({ where: { id: entryId }, data: { paymentStatus: status } });
    if (status === "PAID") notifyUsers([e.captainId], { title: "✅ Entry fee received", body: `${e.tournament.title}: the organiser confirmed ${e.name}'s payment.`, url: `/leagues/${e.tournamentId}` });
    revalidatePath(`/leagues/${e.tournamentId}`);
    return { ok: status === "PAID" ? "Marked as paid." : status === "WAIVED" ? "Fee waived." : "Marked as not paid." };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Couldn't save." };
  }
}

/** Captain: take back a registration that isn't approved yet. */
export async function withdrawRegistration(entryId: string): Promise<Result> {
  const me = await getSessionUser();
  const e = await prisma.tournamentTeam.findUnique({ where: { id: entryId }, select: { tournamentId: true, captainId: true, registrationStatus: true, selfRegistered: true } });
  if (!me || !e || e.captainId !== me.id || !e.selfRegistered) return { error: "Not allowed." };
  if (e.registrationStatus === "APPROVED") return { error: "Approved teams can't withdraw here. Contact the organiser." };
  await prisma.tournamentTeam.delete({ where: { id: entryId } });
  revalidatePath(`/leagues/${e.tournamentId}`);
  revalidatePath(`/leagues/${e.tournamentId}/register`);
  return { ok: "Registration withdrawn." };
}
