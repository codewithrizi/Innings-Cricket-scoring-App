import MatchPrefsPanel from "@/components/MatchPrefsSheet";

/** Settings card: match view preferences (win chance view, score projections). */
export default function OddsToggle() {
  return (
    <section className="metal-card m-4 p-4">
      <h2 className="mb-3 text-[16px] font-bold text-ink">Match preferences</h2>
      <MatchPrefsPanel />
    </section>
  );
}
