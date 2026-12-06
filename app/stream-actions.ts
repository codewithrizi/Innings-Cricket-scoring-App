"use server";

import { featureOn } from "@/lib/feature-flags";

import { revalidatePath } from "next/cache";
import { adminFor } from "@/lib/admin";
import { prisma, hasDatabase } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { newTokenCode, normaliseToken, overlayKey } from "@/lib/stream";
import { overlayLocked } from "@/lib/settings";
import { passLeft, planFor, spendUnlock } from "@/lib/billing-server";

export interface OverlayInfo {
  unlocked: boolean;
  /** The signed-in user's fixed link: shows whichever of their unlocked matches is on */
  personalPath: string | null;
  /** Path of the overlay page (with its secret key) when unlocked */
  path: string | null;
  scope: "MATCH" | "EVENT" | null;
  inEvent: boolean;
  /** Ways to unlock this match the user has right now (only while locked) */
  options: UnlockOptions | null;
}

export interface UnlockOptions {
  /** Free trial matches left (each after a rewarded video) */
  trialsLeft: number;
  /** Single-match tokens bought */
  credits: number;
  /** Matches left on a pass for this tournament (0 when the match isn't in one) */
  passLeft: number;
  /** Pro Plus matches left this year */
  proPlusLeft: number;
  tournamentId: string | null;
}

function cleanDevice(d: unknown): string | null {
  return typeof d === "string" && /^[a-z0-9-]{8,64}$/i.test(d) ? d : null;
}

async function isAdmin(userId: string | undefined): Promise<boolean> {
  return !!(await adminFor(userId));
}

async function personalPath(userId: string): Promise<string> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { overlayKey: true } });
  let key = u?.overlayKey;
  if (!key) {
    key = overlayKey();
    await prisma.user.update({ where: { id: userId }, data: { overlayKey: key } });
  }
  return `/overlay/u/${key}`;
}

async function info(matchId: string, userId?: string, deviceId?: string | null): Promise<OverlayInfo | null> {
  const m = await prisma.liveMatch.findUnique({ where: { id: matchId }, select: { id: true, overlayKey: true, overlayUnlocked: true, tournamentId: true, tournament: { select: { overlayUnlocked: true } } } });
  if (!m) return null;
  let unlocked = !(await overlayLocked()) || m.overlayUnlocked || !!m.tournament?.overlayUnlocked;
  // Reviewer / partner accounts and admins: unlock this match without a code
  if (!unlocked && userId) {
    const u = await prisma.user.findUnique({ where: { id: userId }, select: { streamFree: true } });
    if (u?.streamFree || (await isAdmin(userId))) {
      await prisma.liveMatch.update({ where: { id: m.id }, data: { overlayUnlocked: true } });
      unlocked = true;
    }
  }
  let key = m.overlayKey;
  if (unlocked && !key) {
    key = overlayKey();
    await prisma.liveMatch.update({ where: { id: m.id }, data: { overlayKey: key } });
  }
  let options: UnlockOptions | null = null;
  if (!unlocked && userId) {
    const plan = await planFor(userId, { deviceId });
    options = { trialsLeft: plan.trialsLeft, credits: plan.goLiveCredits, passLeft: await passLeft(userId, m.tournamentId), proPlusLeft: plan.proPlusLeft, tournamentId: m.tournamentId };
  }
  return { unlocked, personalPath: unlocked && userId ? await personalPath(userId) : null, path: unlocked ? `/overlay/${m.id}?k=${key}` : null, scope: m.tournament?.overlayUnlocked ? "EVENT" : m.overlayUnlocked ? "MATCH" : null, inEvent: !!m.tournamentId, options };
}

/** Overlay state for the match (and its link when unlocked). Signed-in users only. */
export async function getOverlayInfo(matchId: string, device?: string): Promise<OverlayInfo | { error: string }> {
  if (!hasDatabase) return { error: "Database is not connected yet." };
  const me = await getSessionUser();
  if (!me) return { error: "Sign in to use the live-stream overlay." };
  const i = await info(matchId, me.id, cleanDevice(device));
  if (!i) return { error: "Start the match first (score the first ball), then open the overlay." };
  return i;
}

/** Unlock the overlay with an access code. MATCH codes unlock this match, EVENT codes the whole tournament / series. */
export async function redeemStreamToken(matchId: string, raw: string): Promise<OverlayInfo | { error: string }> {
  if (!hasDatabase) return { error: "Database is not connected yet." };
  const me = await getSessionUser();
  if (!me) return { error: "Sign in first." };
  const code = normaliseToken(raw);
  if (!code) return { error: "That doesn't look like an access code. It looks like INN-XXXX-XXXX." };
  const m = await prisma.liveMatch.findUnique({ where: { id: matchId }, select: { id: true, tournamentId: true } });
  if (!m) return { error: "Start the match first (score the first ball), then add the code." };
  const t = await prisma.streamToken.findUnique({ where: { code } });
  if (!t || t.revoked) return { error: "This access code is not valid." };
  if (t.redeemedAt) return { error: "This access code has already been used." };
  if (t.scope === "EVENT" && !m.tournamentId) return { error: "This code is for a tournament or series. Use it on a match that belongs to one." };
  // Claim the code atomically so it can only be used once
  const claimed = await prisma.streamToken.updateMany({
    where: { id: t.id, redeemedAt: null, revoked: false },
    data: { redeemedAt: new Date(), redeemedById: me.id, liveMatchId: m.id, tournamentId: t.scope === "EVENT" ? m.tournamentId : null },
  });
  if (claimed.count === 0) return { error: "This access code has already been used." };
  if (t.scope === "EVENT") await prisma.tournament.update({ where: { id: m.tournamentId! }, data: { overlayUnlocked: true } });
  else await prisma.liveMatch.update({ where: { id: m.id }, data: { overlayUnlocked: true } });
  revalidatePath(`/match/${m.id}`);
  return (await info(m.id, me.id))!;
}

/**
 * Free trial: unlock this match after the player watched a rewarded video (only while ads are on).
 * 5 matches per account and per phone; after that a token, pass or Pro Plus is needed.
 */
export async function unlockWithAd(matchId: string, device?: string): Promise<OverlayInfo | { error: string }> {
  if (!hasDatabase) return { error: "Database is not connected yet." };
  if (!(await featureOn("ads"))) return { error: "Not available right now." };
  const me = await getSessionUser();
  if (!me) return { error: "Sign in first." };
  const m = await prisma.liveMatch.findUnique({ where: { id: matchId }, select: { id: true, tournamentId: true } });
  if (!m) return { error: "Start the match first (score the first ball), then unlock it." };
  const err = await spendUnlock(me.id, m, "TRIAL", cleanDevice(device));
  if (err) return { error: err };
  revalidatePath(`/match/${m.id}`);
  return (await info(m.id, me.id, cleanDevice(device)))!;
}

/** Unlock this match with something the user bought: a match token, the tournament pass, or Pro Plus. */
export async function unlockWithPurchase(matchId: string, source: "CREDIT" | "PASS" | "PRO_PLUS", device?: string): Promise<OverlayInfo | { error: string }> {
  if (!hasDatabase) return { error: "Database is not connected yet." };
  if (source !== "CREDIT" && source !== "PASS" && source !== "PRO_PLUS") return { error: "Bad request." };
  const me = await getSessionUser();
  if (!me) return { error: "Sign in first." };
  const m = await prisma.liveMatch.findUnique({ where: { id: matchId }, select: { id: true, tournamentId: true } });
  if (!m) return { error: "Start the match first (score the first ball), then unlock it." };
  const err = await spendUnlock(me.id, m, source, cleanDevice(device));
  if (err) return { error: err };
  revalidatePath(`/match/${m.id}`);
  return (await info(m.id, me.id, cleanDevice(device)))!;
}

// ── Admin ────────────────────────────────────────────────────────────────────

export async function createStreamTokens(scope: "MATCH" | "EVENT", count: number, note: string): Promise<{ codes?: string[]; error?: string }> {
  const me = await getSessionUser();
  if (!(await isAdmin(me?.id))) return { error: "Only the app admin can make access codes." };
  const n = Math.max(1, Math.min(50, Math.floor(count) || 1));
  const codes: string[] = [];
  for (let i = 0; i < n; i++) {
    for (let tries = 0; tries < 5; tries++) {
      const code = newTokenCode();
      try {
        await prisma.streamToken.create({ data: { code, scope: scope === "EVENT" ? "EVENT" : "MATCH", note: note.trim().slice(0, 80) || null, createdById: me!.id } });
        codes.push(code);
        break;
      } catch {
        /* collision, retry */
      }
    }
  }
  revalidatePath("/admin/tokens");
  return { codes };
}

export async function revokeStreamToken(id: string): Promise<void> {
  const me = await getSessionUser();
  if (!(await isAdmin(me?.id))) return;
  await prisma.streamToken.updateMany({ where: { id, redeemedAt: null }, data: { revoked: true } });
  revalidatePath("/admin/tokens");
}
