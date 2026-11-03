import { hasDatabase } from "@/lib/prisma";
import { currentOverlayMatch } from "@/lib/stream-current";
import PersonalOverlay from "@/components/PersonalOverlay";

export const dynamic = "force-dynamic";
export const metadata = { title: "Live scoreboard", robots: { index: false, follow: false } };

/** One link for every match: paste it in Larix / OBS once. */
export default async function PersonalOverlayPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const ok = hasDatabase && /^[a-z0-9]{16,40}$/.test(key);
  const initial = ok ? await currentOverlayMatch(key) : null;
  return (
    <>
      <style>{`html,body{background:transparent!important;background-image:none!important;padding:0!important;margin:0!important;overflow:hidden}`}</style>
      {ok && <PersonalOverlay userKey={key} initial={initial} />}
    </>
  );
}
