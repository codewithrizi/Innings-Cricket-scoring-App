import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { BallByBall, InningsCard, teamName } from "../../src/ui/ScorecardViews";
import { router, useLocalSearchParams } from "expo-router";
import { List, Table2 } from "lucide-react-native";
import { loadMatch, type StoredMatch } from "../../src/matches";
import { replay, type InningsState } from "../../src/shared/scoring-engine";
import { Button, ErrorText, Header, RoundButton, Segmented } from "../../src/ui/kit";
import { GLYPH, img, usePosterEngine } from "../../src/PosterEngine";
import { shareImage } from "../../src/share";
import { C, R } from "../../src/theme";

/** Scorecard and ball-by-ball for a match stored on this phone. */
export default function Scorecard() {
  const { id, view } = useLocalSearchParams<{ id: string; view?: string }>();
  const [match, setMatch] = useState<StoredMatch | null | undefined>(undefined);
  const [tab, setTab] = useState(0);
  const [mode, setMode] = useState<"card" | "balls">(view === "balls" ? "balls" : "card");
  const engine = usePosterEngine();
  const [sharing, setSharing] = useState(false);
  const [shareErr, setShareErr] = useState<string | null>(null);
  useEffect(() => {
    void loadMatch(id).then(setMatch);
  }, [id]);
  const state = useMemo(() => {
    if (!match) return null;
    try {
      return replay(match.setup, match.events);
    } catch {
      return null;
    }
  }, [match]);

  if (match === undefined) return <ActivityIndicator style={{ flex: 1 }} color={C.purple} />;
  if (!match || !state)
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Header title="Scorecard" back />
        <Text style={{ padding: 20, color: C.muted }}>This match isn't on this phone.</Text>
      </View>
    );

  const innings = state.innings.filter((i) => i.balls.length > 0 || Object.keys(i.batters).length > 0);
  const inn = innings[Math.min(tab, Math.max(0, innings.length - 1))];
  const label = (i: InningsState, n: number) => (i.isSuperOver ? `Super over ${n - 1}` : `${teamName(state, i.battingTeamId, true)} Inn`);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header
        title={mode === "card" ? "Scorecard" : "Ball by Ball"}
        back
        right={<RoundButton onPress={() => setMode(mode === "card" ? "balls" : "card")}>{mode === "card" ? <List color={C.purple} size={20} /> : <Table2 color={C.purple} size={20} />}</RoundButton>}
      >
        {innings.length > 1 && <View style={{ marginTop: 10 }}><Segmented options={innings.map(label)} value={Math.min(tab, innings.length - 1)} onChange={setTab} /></View>}
      </Header>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {state.result && (
          <View style={st.result}>
            <Text style={st.resultText}>{state.result.summary}</Text>
          </View>
        )}
        {!inn ? (
          <Text style={{ color: C.muted, textAlign: "center", marginTop: 30 }}>No balls scored yet.</Text>
        ) : mode === "card" ? (
          <InningsCard state={state} inn={inn} title={label(inn, innings.indexOf(inn))} />
        ) : (
          <BallByBall state={state} inn={inn} />
        )}
        <Button
          title="Share scorecard image"
          kind="light"
          loading={sharing}
          onPress={async () => {
            setSharing(true);
            setShareErr(null);
            try {
              const logos: Record<string, unknown> = { [match.setup.teamA.id]: img(match.setup.teamA.logoUrl), [match.setup.teamB.id]: img(match.setup.teamB.logoUrl) };
              const dataUrl = await engine.render({ kind: "scorecard", data: { setup: match.setup, events: match.events, extras: { tournament: null, potm: null, logos, glyph: GLYPH } }, design: "", size: "" });
              await shareImage(dataUrl, `${match.setup.teamA.shortName}-vs-${match.setup.teamB.shortName}`);
            } catch (e) {
              setShareErr(e instanceof Error ? e.message : "Couldn't make the image.");
            }
            setSharing(false);
          }}
          style={{ marginTop: 18 }}
        />
        <ErrorText>{shareErr}</ErrorText>
        {state.phase !== "COMPLETED" && !match.handedOver && <Button title="Back to scoring" onPress={() => router.replace(`/score/${id}`)} style={{ marginTop: 18 }} />}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  result: { backgroundColor: C.purpleSoft, borderRadius: R.md, padding: 12, marginBottom: 14 },
  resultText: { color: C.purpleDeep, fontWeight: "800", fontSize: 15, textAlign: "center" },
});
