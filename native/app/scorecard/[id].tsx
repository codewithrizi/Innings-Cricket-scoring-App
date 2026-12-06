import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { loadMatch, type StoredMatch } from "../../src/matches";
import { economy, formatOvers, replay, strikeRate, type InningsState, type MatchState } from "../../src/shared/scoring-engine";
import { Button, Header } from "../../src/ui/kit";
import { C, R } from "../../src/theme";

export default function Scorecard() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [match, setMatch] = useState<StoredMatch | null | undefined>(undefined);
  const [tab, setTab] = useState(0);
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

  if (match === undefined) return <ActivityIndicator style={{ flex: 1 }} color={C.green} />;
  if (!match || !state)
    return (
      <View style={{ flex: 1 }}>
        <Header title="Scorecard" back />
        <Text style={{ padding: 20, color: C.muted }}>This match isn't on this phone.</Text>
      </View>
    );

  const innings = state.innings.filter((i) => i.balls.length > 0 || Object.keys(i.batters).length > 0);
  const inn = innings[Math.min(tab, innings.length - 1)];

  return (
    <View style={{ flex: 1, backgroundColor: C.canvas }}>
      <Header title={`${match.setup.teamA.name} vs ${match.setup.teamB.name}`} subtitle={match.setup.title} back>
        {state.result && <Text style={st.result}>{state.result.summary}</Text>}
        <View style={st.tabs}>
          {innings.map((i, n) => {
            const team = teamName(state, i.battingTeamId, true);
            return (
              <Pressable key={n} onPress={() => setTab(n)} style={[st.tab, n === tab && st.tabOn]}>
                <Text style={[st.tabText, n === tab && { color: C.navy }]}>
                  {i.isSuperOver ? "Super over " : ""}
                  {team} {i.runs}/{i.wickets}
                </Text>
                <Text style={[st.tabSub, n === tab && { color: C.muted }]}>{formatOvers(i.legalBalls, state.setup.rules.ballsPerOver)} ov</Text>
              </Pressable>
            );
          })}
        </View>
      </Header>

      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 40 }}>
        {inn ? <InningsCard state={state} inn={inn} /> : <Text style={{ color: C.muted }}>No balls scored yet.</Text>}
        {state.phase !== "COMPLETED" && !match.handedOver && <Button title="Back to scoring" onPress={() => router.replace(`/score/${id}`)} style={{ marginTop: 16 }} />}
      </ScrollView>
    </View>
  );
}

function teamName(state: MatchState, id: string, short = false) {
  const t = state.setup.teamA.id === id ? state.setup.teamA : state.setup.teamB;
  return short ? t.shortName : t.name;
}

function InningsCard({ state, inn }: { state: MatchState; inn: InningsState }) {
  const bpo = state.setup.rules.ballsPerOver;
  const batters = Object.values(inn.batters).sort((a, b) => a.orderIndex - b.orderIndex);
  const bowlers = Object.values(inn.bowlers).filter((b) => b.legalBalls > 0 || b.runs > 0);
  const team = state.setup.teamA.id === inn.battingTeamId ? state.setup.teamA : state.setup.teamB;
  const didNotBat = team.players.filter((p) => !inn.batters[p.id]);
  const ex = inn.extras;
  const nameOf = (pid: string) => [...state.setup.teamA.players, ...state.setup.teamB.players].find((p) => p.id === pid)?.name ?? "";

  return (
    <>
      <View style={st.card}>
        <View style={[st.row, st.headRow]}>
          <Text style={[st.cName, st.head]}>Batter</Text>
          <Text style={[st.cNum, st.head]}>R</Text>
          <Text style={[st.cNum, st.head]}>B</Text>
          <Text style={[st.cNum, st.head]}>4s</Text>
          <Text style={[st.cNum, st.head]}>6s</Text>
          <Text style={[st.cWide, st.head]}>SR</Text>
        </View>
        {batters.map((b) => (
          <View key={b.id} style={st.row}>
            <View style={st.cName}>
              <Text style={st.name} numberOfLines={1}>
                {b.name}
                {!b.isOut && !b.isRetired && (b.id === inn.strikerId || b.id === inn.nonStrikerId) ? " *" : ""}
              </Text>
              <Text style={st.how} numberOfLines={1}>
                {b.isOut ? b.dismissal : b.isRetired ? "retired hurt" : "not out"}
              </Text>
            </View>
            <Text style={[st.cNum, st.bold]}>{b.runs}</Text>
            <Text style={st.cNum}>{b.balls}</Text>
            <Text style={st.cNum}>{b.fours}</Text>
            <Text style={st.cNum}>{b.sixes}</Text>
            <Text style={st.cWide}>{strikeRate(b.runs, b.balls).toFixed(1)}</Text>
          </View>
        ))}
        <View style={st.foot}>
          <Text style={st.footText}>
            Extras {ex.wides + ex.noBalls + ex.byes + ex.legByes + ex.penalty} (wd {ex.wides}, nb {ex.noBalls}, b {ex.byes}, lb {ex.legByes}
            {ex.penalty ? `, pen ${ex.penalty}` : ""})
          </Text>
          <Text style={st.total}>
            Total {inn.runs}/{inn.wickets} ({formatOvers(inn.legalBalls, bpo)} ov)
          </Text>
          {didNotBat.length > 0 && <Text style={st.footText}>Did not bat: {didNotBat.map((p) => p.name).join(", ")}</Text>}
        </View>
      </View>

      <View style={[st.card, { marginTop: 12 }]}>
        <View style={[st.row, st.headRow]}>
          <Text style={[st.cName, st.head]}>Bowler</Text>
          <Text style={[st.cNum, st.head]}>O</Text>
          <Text style={[st.cNum, st.head]}>M</Text>
          <Text style={[st.cNum, st.head]}>R</Text>
          <Text style={[st.cNum, st.head]}>W</Text>
          <Text style={[st.cWide, st.head]}>Econ</Text>
        </View>
        {bowlers.map((b) => (
          <View key={b.id} style={st.row}>
            <Text style={[st.cName, st.name]} numberOfLines={1}>
              {b.name}
            </Text>
            <Text style={st.cNum}>{formatOvers(b.legalBalls, bpo)}</Text>
            <Text style={st.cNum}>{b.maidens}</Text>
            <Text style={st.cNum}>{b.runs}</Text>
            <Text style={[st.cNum, st.bold]}>{b.wickets}</Text>
            <Text style={st.cWide}>{economy(b.runs, b.legalBalls, bpo).toFixed(2)}</Text>
          </View>
        ))}
      </View>

      {inn.fallOfWickets.length > 0 && (
        <View style={[st.card, { marginTop: 12 }]}>
          <Text style={st.sub}>Fall of wickets</Text>
          <Text style={st.fow}>{inn.fallOfWickets.map((f) => `${f.runs}/${f.wicket} (${nameOf(f.playerId)}, ${f.overs})`).join("  ·  ")}</Text>
        </View>
      )}
    </>
  );
}

const st = StyleSheet.create({
  result: { color: C.gold, fontWeight: "800", fontSize: 15, marginTop: 10 },
  tabs: { flexDirection: "row", gap: 8, marginTop: 14, flexWrap: "wrap" },
  tab: { flexGrow: 1, backgroundColor: C.navy2, borderRadius: R.md, paddingVertical: 10, paddingHorizontal: 12, borderWidth: 1, borderColor: C.line },
  tabOn: { backgroundColor: C.white, borderColor: C.white },
  tabText: { color: C.white, fontWeight: "800", fontSize: 15 },
  tabSub: { color: "rgba(255,255,255,0.6)", fontSize: 12, marginTop: 2 },
  card: { backgroundColor: C.white, borderRadius: R.lg, paddingVertical: 6, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: "#F3F4F6" },
  headRow: { backgroundColor: "#F9FAFB" },
  head: { fontSize: 12, fontWeight: "800", color: C.muted },
  cName: { flex: 1, paddingRight: 6 },
  cNum: { width: 32, textAlign: "right", fontSize: 14, color: C.ink2 },
  cWide: { width: 48, textAlign: "right", fontSize: 14, color: C.ink2 },
  bold: { fontWeight: "800", color: C.ink },
  name: { fontSize: 15, fontWeight: "700", color: C.ink },
  how: { fontSize: 12, color: C.muted, marginTop: 1 },
  foot: { padding: 14, gap: 6 },
  footText: { fontSize: 13, color: C.muted },
  total: { fontSize: 16, fontWeight: "800", color: C.ink },
  sub: { fontSize: 13, fontWeight: "800", color: C.muted, paddingHorizontal: 14, paddingTop: 8 },
  fow: { fontSize: 13, color: C.ink2, padding: 14, lineHeight: 20 },
});
