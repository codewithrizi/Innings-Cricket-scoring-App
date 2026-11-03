import { notFound, redirect } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import DbNotice from "@/components/DbNotice";
import TokenAdmin, { type TokenRow } from "@/components/TokenAdmin";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasDatabase } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Access codes" };

/** App admin only: make and track live-stream access codes. */
export default async function TokensPage() {
  if (!hasDatabase) return <DbNotice />;
  const s = await getSessionUser();
  if (!s) redirect("/login?next=/admin/tokens");
  const me = await prisma.user.findUnique({ where: { id: s.id }, select: { role: true } });
  if (me?.role !== "ADMIN") notFound();
  const rows = await prisma.streamToken.findMany({
    orderBy: { createdAt: "desc" },
    take: 300,
    select: { id: true, code: true, scope: true, note: true, createdAt: true, redeemedAt: true, revoked: true, liveMatchId: true, tournamentId: true, redeemedBy: { select: { name: true, playerCode: true } } },
  });
  const [mIds, tIds] = [[...new Set(rows.map((r) => r.liveMatchId).filter(Boolean))] as string[], [...new Set(rows.map((r) => r.tournamentId).filter(Boolean))] as string[]];
  const [ms, ts] = await Promise.all([
    mIds.length ? prisma.liveMatch.findMany({ where: { id: { in: mIds } }, select: { id: true, title: true } }) : [],
    tIds.length ? prisma.tournament.findMany({ where: { id: { in: tIds } }, select: { id: true, title: true } }) : [],
  ]);
  const title = new Map([...ms.map((m) => [m.id, m.title] as const), ...ts.map((t) => [t.id, t.title] as const)]);
  const list: TokenRow[] = rows.map((r) => ({
    id: r.id,
    code: r.code,
    scope: r.scope === "EVENT" ? "EVENT" : "MATCH",
    note: r.note,
    createdAt: r.createdAt.toISOString(),
    usedAt: r.redeemedAt?.toISOString() ?? null,
    usedBy: r.redeemedBy ? `${r.redeemedBy.name ?? "Player"}${r.redeemedBy.playerCode ? ` (@${r.redeemedBy.playerCode})` : ""}` : null,
    usedOn: (r.tournamentId && title.get(r.tournamentId)) || (r.liveMatchId && title.get(r.liveMatchId)) || null,
    revoked: r.revoked,
  }));
  return (
    <div>
      <PageHeader title="Access codes" subtitle="Live stream scoreboard" back="/account" />
      <TokenAdmin rows={list} />
    </div>
  );
}
