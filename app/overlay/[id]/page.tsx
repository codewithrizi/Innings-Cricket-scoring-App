import { prisma, hasDatabase } from "@/lib/prisma";
import { overlayLocked } from "@/lib/settings";
import OverlayBoard from "@/components/OverlayBoard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Live scoreboard", robots: { index: false, follow: false } };

/** Browser-source page for OBS / Larix / PRISM: transparent, no app chrome. */
export default async function OverlayPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ k?: string }> }) {
  const { id } = await params;
  const { k } = await searchParams;
  let ok = false;
  if (hasDatabase && k) {
    const m = await prisma.liveMatch.findUnique({ where: { id }, select: { overlayKey: true, overlayUnlocked: true, status: true, tournament: { select: { overlayUnlocked: true } } } });
    ok = !!m && m.status !== "RESET" && m.overlayKey === k && (!(await overlayLocked()) || m.overlayUnlocked || !!m.tournament?.overlayUnlocked);
  }
  return (
    <>
      <style>{`html,body{background:transparent!important;background-image:none!important;padding:0!important;margin:0!important;overflow:hidden}`}</style>
      {ok ? <OverlayBoard matchId={id} /> : <p style={{ position: "fixed", left: 16, bottom: 16, margin: 0, padding: "8px 14px", borderRadius: 10, background: "rgba(0,0,0,.6)", color: "#fff", font: "600 14px sans-serif" }}>Scoreboard link is not valid or the match is locked.</p>}
    </>
  );
}
