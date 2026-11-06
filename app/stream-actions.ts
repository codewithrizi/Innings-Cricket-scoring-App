"use server";

import { featureOn } from "@/lib/feature-flags";

import { revalidatePath } from "next/cache";
import { adminFor } from "@/lib/admin";
import { prisma, hasDatabase } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { newTokenCode, normaliseToken, overlayKey } from "@/lib/stream";
import { overlayLocked } from "@/lib/settings";

export interface OverlayInfo {
  unlocked: boolean;
  /** The signed-in user's fixed link: shows whichever of their unlocked matches is on */
  personalPath: string | null;
  /** Path of the overlay page (with its secret key) when unlocked */
  path: string | null;
  scope: "MATCH" | "EVENT" | null;
  inEvent: boolean;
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

async function info(matchId: string, userId?: string): Promise<OverlayInfo | null> {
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
  return { unlocked, personalPath: unlocked && userId ? await personalPath(userId) : null, path: unlocked ? `/overlay/${m.id}?k=${key}` : null, scope: m.tournament?.overlayUnlocked ? "EVENT" : m.overlayUnlocked ? "MATCH" : null, inEvent: !!m.tournamentId };
}

/** Overlay state for the match (and its link when unlocked). Signed-in users only. */
export async function getOverlayInfo(matchId: string): Promise<OverlayInfo | { error: string }> {
  if (!hasDatabase) return { error: "Database is not connected yet." };
  const me = await getSessionUser();
  if (!me) return { error: "Sign in to use the live-stream overlay." };
  const i = await info(matchId, me.id);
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

/** Unlock this match after the player watched a rewarded video (only while ads are switched on). */
export async function unlockWithAd(matchId: string): Promise<OverlayInfo | { error: string }> {
  if (!hasDatabase) return { error: "Database is not connected yet." };
  if (!(await featureOn("ads"))) return { error: "Not available right now." };
  const me = await getSessionUser();
  if (!me) return { error: "Sign in first." };
  const m = await prisma.liveMatch.findUnique({ where: { id: matchId }, select: { id: true } });
  if (!m) return { error: "Start the match first (score the first ball), then unlock it." };
  await prisma.liveMatch.update({ where: { id: m.id }, data: { overlayUnlocked: true } });
  revalidatePath(`/match/${m.id}`);
  return (await info(m.id, me.id))!;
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
