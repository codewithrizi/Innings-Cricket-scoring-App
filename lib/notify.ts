import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { fixtureUserIds, pushToUsers, type PushMessage } from "@/lib/push";
import { addedToSquad, matchResult, matchStarted } from "@/lib/push-messages";

/** Send after the response is done, never failing the request. */
export function later(fn: () => Promise<unknown>) {
  try {
    after(() => fn().catch(() => undefined));
  } catch {
    void fn().catch(() => undefined);
  }
}

export function notifyUsers(ids: (string | null | undefined)[], msg: PushMessage) {
  later(() => pushToUsers(ids, msg));
}

/** A tournament fixture just went live / finished: tell both squads. */
export function notifyFixture(kind: "start" | "result", liveId: string, fixtureId: string, v: { a: string; b: string; result?: string | null }) {
  later(async () => {
    const [ids, fx] = await Promise.all([fixtureUserIds(fixtureId), prisma.match.findUnique({ where: { id: fixtureId }, select: { tournament: { select: { title: true } } } })]);
    const event = fx?.tournament?.title ?? "Tournament";
    const m = kind === "start" ? matchStarted({ a: v.a, b: v.b, event }) : matchResult({ result: v.result ?? `${v.a} vs ${v.b}`, event });
    await pushToUsers(ids, { ...m, url: `/match/${liveId}` });
  });
}

export function notifyAddedToTeam(userIds: string[], team: string, event: string, url: string) {
  if (!userIds.length) return;
  notifyUsers(userIds, { ...addedToSquad({ team, event }), url });
}
