"use server";

import { revalidatePath } from "next/cache";
import { prisma, hasDatabase } from "@/lib/prisma";
import { adminFor, logAdmin, OWNER_ID } from "@/lib/admin";
import { getSessionUser } from "@/lib/session";
import { cleanUsername, playerIdKeys, usernameError } from "@/lib/username";
import { pushConfigured, pushToAll } from "@/lib/push";
import { setOverlayLocked } from "@/lib/settings";
import { setFlag } from "@/lib/feature-flags";
import { FEATURES, type FeatureKey } from "@/lib/features";

export type AdminKind = "match" | "tournament" | "club" | "team" | "user";
export type AdminResult = { ok?: string; error?: string };

const KINDS: AdminKind[] = ["match", "tournament", "club", "team", "user"];

async function guard() {
  if (!hasDatabase) throw new Error("Database is not connected yet.");
  const s = await getSessionUser();
  const a = await adminFor(s?.id);
  if (!a) throw new Error("Not allowed.");
  return a;
}

function fail(e: unknown): AdminResult {
  return { error: e instanceof Error ? e.message : "Something went wrong." };
}

/** Permanently delete anything in the app. Needs the word DELETE typed in. */
export async function adminDelete(kind: AdminKind, id: string, confirm: string): Promise<AdminResult> {
  try {
    const a = await guard();
    if (!KINDS.includes(kind) || !id) return { error: "Unknown item." };
    if (confirm.trim().toUpperCase() !== "DELETE") return { error: "Type DELETE to confirm." };
    let label = id;
    if (kind === "match") {
      const m = await prisma.liveMatch.findUnique({ where: { id }, select: { title: true } });
      if (!m) return { error: "Already deleted." };
      label = m.title;
      await prisma.liveMatch.delete({ where: { id } });
    } else if (kind === "tournament") {
      const t = await prisma.tournament.findUnique({ where: { id }, select: { title: true } });
      if (!t) return { error: "Already deleted." };
      label = t.title;
      await prisma.$transaction([prisma.liveMatch.deleteMany({ where: { tournamentId: id } }), prisma.tournament.delete({ where: { id } })]);
    } else if (kind === "club") {
      const c = await prisma.club.findUnique({ where: { id }, select: { name: true } });
      if (!c) return { error: "Already deleted." };
      label = c.name;
      await prisma.club.delete({ where: { id } });
    } else if (kind === "team") {
      const t = await prisma.team.findUnique({ where: { id }, select: { name: true } });
      if (!t) return { error: "Already deleted." };
      label = t.name;
      await prisma.team.delete({ where: { id } });
    } else {
      const u = await prisma.user.findUnique({ where: { id }, select: { name: true, playerCode: true, role: true } });
      if (!u) return { error: "Already deleted." };
      if (id === OWNER_ID) return { error: "The owner account can't be deleted here." };
      if (id === a.id) return { error: "Delete your own account from your profile." };
      if (u.role === "ADMIN" && !a.isOwner) return { error: "Only the owner can delete another admin." };
      label = `${u.name ?? "Player"} @${u.playerCode ?? "-"}`;
      await prisma.$transaction([
        prisma.teamPlayer.updateMany({ where: { userId: id }, data: { userId: null } }),
        prisma.teamSquadMember.updateMany({ where: { userId: id }, data: { userId: null } }),
        prisma.clubMember.updateMany({ where: { userId: id }, data: { userId: null } }),
        prisma.user.delete({ where: { id } }),
      ]);
    }
    await logAdmin(a.id, `delete ${kind}`, id, label);
    revalidatePath("/admin");
    revalidatePath("/");
    return { ok: `Deleted ${label}.` };
  } catch (e) {
    return fail(e);
  }
}

/** Rename a match, tournament / series, club or team. */
export async function adminRename(kind: AdminKind, id: string, name: string): Promise<AdminResult> {
  try {
    const a = await guard();
    const v = name.trim();
    if (v.length < 2 || v.length > 80) return { error: "Name needs 2–80 characters." };
    if (kind === "match") await prisma.liveMatch.update({ where: { id }, data: { title: v } });
    else if (kind === "tournament") await prisma.tournament.update({ where: { id }, data: { title: v } });
    else if (kind === "club") await prisma.club.update({ where: { id }, data: { name: v } });
    else if (kind === "team") await prisma.team.update({ where: { id }, data: { name: v } });
    else return { error: "Use Edit player for players." };
    await logAdmin(a.id, `rename ${kind}`, id, v);
    revalidatePath("/admin");
    return { ok: "Saved." };
  } catch (e) {
    return fail(e);
  }
}

/** Fix a player's name or username, or take down a bad photo. */
export async function adminEditUser(id: string, name: string, username: string, removePhoto: boolean): Promise<AdminResult> {
  try {
    const a = await guard();
    const target = await prisma.user.findUnique({ where: { id }, select: { role: true } });
    if (!target) return { error: "Player not found." };
    if ((id === OWNER_ID || target.role === "ADMIN") && !a.isOwner && id !== a.id) return { error: "Only the owner can edit another admin." };
    const n = name.trim();
    if (n.length < 2 || n.length > 60) return { error: "Name needs 2–60 characters." };
    const u = cleanUsername(username);
    const bad = usernameError(u);
    if (bad) return { error: bad };
    const taken = await prisma.user.findFirst({ where: { playerCode: u, NOT: { id } }, select: { id: true } });
    if (taken) return { error: `@${u} is already taken.` };
    await prisma.user.update({ where: { id }, data: { name: n, playerCode: u, ...(removePhoto ? { photoUrl: null, image: null, photoCutUrl: null } : {}) } });
    await prisma.teamPlayer.updateMany({ where: { userId: id }, data: { displayName: n, ...(removePhoto ? { photoUrl: null, photoCutUrl: null } : {}) } });
    await prisma.teamSquadMember.updateMany({ where: { userId: id }, data: { displayName: n, ...(removePhoto ? { photoUrl: null, photoCutUrl: null } : {}) } });
    await logAdmin(a.id, "edit user", id, `${n} @${u}${removePhoto ? " (photo removed)" : ""}`);
    revalidatePath("/admin");
    return { ok: "Player saved." };
  } catch (e) {
    return fail(e);
  }
}

/** Owner only: give someone admin powers by their username. */
export async function grantAdmin(username: string): Promise<AdminResult> {
  try {
    const a = await guard();
    if (!a.isOwner) return { error: "Only the owner can add admins." };
    const keys = playerIdKeys(username);
    const u = keys.length ? await prisma.user.findFirst({ where: { playerCode: { in: keys } }, select: { id: true, name: true, playerCode: true, role: true } }) : null;
    if (!u) return { error: "No player with that username." };
    if (u.role === "ADMIN" || u.id === OWNER_ID) return { error: `${u.name ?? "They"} is already an admin.` };
    await prisma.user.update({ where: { id: u.id }, data: { role: "ADMIN" } });
    await logAdmin(a.id, "grant admin", u.id, `@${u.playerCode}`);
    revalidatePath("/admin");
    return { ok: `${u.name ?? "Player"} is now an admin.` };
  } catch (e) {
    return fail(e);
  }
}

/** Owner only: take admin powers away. */
export async function revokeAdmin(userId: string): Promise<AdminResult> {
  try {
    const a = await guard();
    if (!a.isOwner) return { error: "Only the owner can remove admins." };
    if (userId === OWNER_ID) return { error: "The owner always stays admin." };
    await prisma.user.update({ where: { id: userId }, data: { role: "USER" } });
    await logAdmin(a.id, "revoke admin", userId);
    revalidatePath("/admin");
    return { ok: "Admin removed." };
  } catch (e) {
    return fail(e);
  }
}

/** Send a notification to every phone with the app. */
export async function adminBroadcast(title: string, body: string, url: string): Promise<AdminResult> {
  try {
    const a = await guard();
    const t = title.trim(), b = body.trim(), u = url.trim() || "/";
    if (t.length < 3 || t.length > 80) return { error: "Title needs 3–80 characters." };
    if (b.length < 3 || b.length > 240) return { error: "Message needs 3–240 characters." };
    if (!u.startsWith("/")) return { error: "Link must be an app page, like /leagues" };
    if (!pushConfigured()) return { error: "Notifications aren't set up on the server yet (FIREBASE_SERVICE_ACCOUNT)." };
    const n = await pushToAll({ title: t, body: b, url: u });
    await logAdmin(a.id, "broadcast", "all", `${t} (${n} phones)`);
    return { ok: `Sent to ${n} phone${n === 1 ? "" : "s"}.` };
  } catch (e) {
    return fail(e);
  }
}

/** Let this player use the live scoreboard and Go Live without access codes (e.g. the Google Play reviewer). */
export async function adminSetStreamFree(userId: string, on: boolean): Promise<AdminResult> {
  try {
    const a = await guard();
    await prisma.user.update({ where: { id: userId }, data: { streamFree: on } });
    await logAdmin(a.id, on ? "stream free on" : "stream free off", userId);
    revalidatePath("/admin");
    return { ok: on ? "Live stream is free for this player." : "Access code needed again." };
  } catch (e) {
    return fail(e);
  }
}

/** Live stream access codes on (codes / videos needed) or off (Go Live and scoreboard free for everyone). */
export async function adminSetStreamLock(on: boolean): Promise<AdminResult> {
  try {
    const a = await guard();
    await setOverlayLocked(on);
    await logAdmin(a.id, on ? "stream lock on" : "stream lock off", "all");
    revalidatePath("/admin");
    return { ok: on ? "Access codes are on again." : "Go Live and the scoreboard are free for everyone." };
  } catch (e) {
    return fail(e);
  }
}

/** Owner only: switch a feature on or off for everyone. */
export async function adminSetFeature(key: FeatureKey, on: boolean): Promise<AdminResult> {
  try {
    const a = await guard();
    if (!a.isOwner) return { error: "Only the owner can switch features." };
    const f = FEATURES.find((x) => x.key === key);
    if (!f) return { error: "Unknown feature." };
    await setFlag(key, on);
    await logAdmin(a.id, on ? "feature on" : "feature off", key, f.title);
    revalidatePath("/admin");
    return { ok: `${f.title}: ${on ? "on" : "off"} for everyone.` };
  } catch (e) {
    return fail(e);
  }
}
