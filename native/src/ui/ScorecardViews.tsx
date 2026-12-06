import { StyleSheet, Text, View } from "react-native";
import { economy, formatOvers, strikeRate, type BallRecord, type InningsState, type MatchState } from "../shared/scoring-engine";
import { BallCircle, Caps } from "./kit";
import { C, R, shadow } from "../theme";

export function teamName(state: MatchState, id: string, short = false) {
  const t = state.setup.teamA.id === id ? state.setup.teamA : state.setup.teamB;
  return short ? t.name.split(" ")[0].toUpperCase() : t.name;
}

export function InningsCard({ state, inn, title }: { state: MatchState; inn: InningsState; title: string }) {
  const bpo = state.setup.rules.ballsPerOver;
  const batters = Object.values(inn.batters).sort((a, b) => a.orderIndex - b.orderIndex);
  const bowlers = Object.values(inn.bowlers).filter((b) => b.legalBalls > 0 || b.runs > 0);
  const team = state.setup.teamA.id === inn.battingTeamId ? state.setup.teamA : state.setup.teamB;
  const didNotBat = team.players.filter((p) => !inn.batters[p.id]);
  const ex = inn.extras;
  const nameOf = (pid: string) => [...state.setup.teamA.players, ...state.setup.teamB.players].find((p) => p.id === pid)?.name ?? "";

  return (
    <>
      <View style={st.hero}>
        <Text style={st.heroTitle}>{title}</Text>
        <Text style={st.heroScore}>
          {inn.runs}/{inn.wickets} <Text style={st.heroOv}>({formatOvers(inn.legalBalls, bpo)} ov)</Text>
        </Text>
      </View>

      <View style={st.card}>
        <Text style={st.cardTitle}>Batters</Text>
        <View style={st.row}>
          <Text style={[st.cName, st.head]}>Player</Text>
          <Text style={[st.cNum, st.head]}>R</Text>
          <Text style={[st.cNum, st.head]}>B</Text>
          <Text style={[st.cNum, st.head]}>4</Text>
          <Text style={[st.cNum, st.head]}>6</Text>
          <Text style={[st.cWide, st.head]}>SR</Text>
        </View>
        {batters.map((b) => (
          <View key={b.id} style={[st.row, st.line]}>
            <View style={st.cName}>
              <Text style={st.name} numberOfLines={1}>
                {b.name}
                {!b.isOut && !b.isRetired && (b.id === inn.strikerId || b.id === inn.nonStrikerId) ? "  *" : ""}
              </Text>
              <Text style={st.how} numberOfLines={1}>
                {b.isOut ? b.dismissal : b.isRetired ? "Retired hurt" : "Not out"}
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
          <View style={st.footRow}>
            <Text style={st.footLabel}>Extras</Text>
            <Text style={st.footVal}>
              {ex.wides + ex.noBalls + ex.byes + ex.legByes + ex.penalty} <Text style={st.footSmall}>(wd {ex.wides}, nb {ex.noBalls}, b {ex.byes}, lb {ex.legByes}{ex.penalty ? `, pen ${ex.penalty}` : ""})</Text>
            </Text>
          </View>
          <View style={st.footRow}>
            <Text style={[st.footLabel, { color: C.ink, fontWeight: "800" }]}>Total</Text>
            <Text style={[st.footVal, { fontWeight: "900" }]}>
              {inn.runs}/{inn.wickets} <Text style={st.footSmall}>({formatOvers(inn.legalBalls, bpo)} ov)</Text>
            </Text>
          </View>
          {didNotBat.length > 0 && <Text style={st.footSmall}>Did not bat: {didNotBat.map((p) => p.name).join(", ")}</Text>}
        </View>
      </View>

      <View style={[st.card, { marginTop: 14 }]}>
        <Text style={st.cardTitle}>Bowlers</Text>
        <View style={st.row}>
          <Text style={[st.cName, st.head]}>Player</Text>
          <Text style={[st.cNum, st.head]}>O</Text>
          <Text style={[st.cNum, st.head]}>M</Text>
          <Text style={[st.cNum, st.head]}>R</Text>
          <Text style={[st.cNum, st.head]}>W</Text>
          <Text style={[st.cWide, st.head]}>Econ</Text>
        </View>
        {bowlers.map((b) => (
          <View key={b.id} style={[st.row, st.line]}>
            <Text style={[st.cName, st.name]} numberOfLines={1}>
              {b.name}
            </Text>
            <Text style={st.cNum}>{formatOvers(b.legalBalls, bpo)}</Text>
            <Text style={st.cNum}>{b.maidens}</Text>
            <Text style={st.cNum}>{b.runs}</Text>
            <Text style={[st.cNum, st.bold, { color: C.purple }]}>{b.wickets}</Text>
            <Text style={st.cWide}>{economy(b.runs, b.legalBalls, bpo).toFixed(2)}</Text>
          </View>
        ))}
      </View>

      {inn.fallOfWickets.length > 0 && (
        <View style={[st.card, { marginTop: 14 }]}>
          <Text style={st.cardTitle}>Fall of wickets</Text>
          {inn.fallOfWickets.map((f) => (
            <View key={f.wicket} style={[st.row, st.line]}>
              <Text style={[st.cName, st.name]}>{nameOf(f.playerId)}</Text>
              <Text style={[st.cWide, st.bold, { width: 70 }]}>
                {f.runs}/{f.wicket}
              </Text>
              <Text style={[st.cWide, { width: 60 }]}>{f.overs} ov</Text>
            </View>
          ))}
        </View>
      )}
    </>
  );
}

/** Every over, newest first: bowler, runs, wickets, score after it and each ball. */
export function BallByBall({ state, inn }: { state: MatchState; inn: InningsState }) {
  const nameOf = (pid: string) => inn.bowlers[pid]?.name ?? "";
  const overs = new Map<number, BallRecord[]>();
  for (const b of inn.balls) overs.set(b.overNumber, [...(overs.get(b.overNumber) ?? []), b]);
  let runs = 0;
  let wkts = 0;
  const rows = [...overs.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([n, balls]) => {
      const r = balls.reduce((x, b) => x + b.totalRuns, 0);
      const w = balls.filter((b) => b.isWicket && b.dismissal?.type !== "RETIRED_HURT").length;
      runs += r;
      wkts += w;
      return { n, balls, r, w, score: `${runs}/${wkts}`, bowler: nameOf(balls[0].bowlerId) };
    })
    .reverse();
  return (
    <>
      <Caps style={{ marginBottom: 10, marginLeft: 4 }}>
        {inn.runs}/{inn.wickets}
      </Caps>
      {rows.map((o) => (
        <View key={o.n} style={st.overCard}>
          <View style={st.overHead}>
            <View style={{ flex: 1 }}>
              <Text style={st.overTitle}>Over {o.n + 1}</Text>
              <Text style={st.overBowler}>{o.bowler}</Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={st.overMeta}>
                {o.r} runs{o.w ? `, ${o.w}W` : ""}
              </Text>
              <Text style={st.overMeta}>Score: {o.score}</Text>
            </View>
          </View>
          <View style={st.overBalls}>
            {o.balls.map((b) => (
              <BallCircle key={b.sequence} b={b} size={34} />
            ))}
          </View>
        </View>
      ))}
    </>
  );
}

const st = StyleSheet.create({
  result: { backgroundColor: C.purpleSoft, borderRadius: R.md, padding: 12, marginBottom: 14 },
  resultText: { color: C.purpleDeep, fontWeight: "800", fontSize: 15, textAlign: "center" },
  hero: { alignItems: "center", paddingVertical: 14 },
  heroTitle: { fontSize: 18, color: C.muted, fontWeight: "600" },
  heroScore: { fontSize: 46, color: C.purple, fontWeight: "900", letterSpacing: -1.5, marginTop: 2 },
  heroOv: { fontSize: 18, color: C.muted, fontWeight: "500", letterSpacing: 0 },
  card: { backgroundColor: C.white, borderRadius: R.lg, paddingVertical: 8, ...shadow },
  cardTitle: { fontSize: 20, fontWeight: "800", color: C.ink, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4 },
  row: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 10 },
  line: { borderTopWidth: 1, borderTopColor: C.border },
  head: { fontSize: 13, color: C.muted, fontWeight: "500" },
  cName: { flex: 1, paddingRight: 6 },
  cNum: { width: 32, textAlign: "right", fontSize: 15, color: C.ink2 },
  cWide: { width: 54, textAlign: "right", fontSize: 15, color: C.ink2 },
  bold: { fontWeight: "800", color: C.ink },
  name: { fontSize: 16, fontWeight: "600", color: C.ink },
  how: { fontSize: 13, color: C.muted, marginTop: 2 },
  foot: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 6, gap: 8, borderTopWidth: 1, borderTopColor: C.border },
  footRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  footLabel: { fontSize: 15, color: C.ink2, fontWeight: "600" },
  footVal: { fontSize: 15, color: C.ink, fontWeight: "700" },
  footSmall: { fontSize: 12, color: C.muted, fontWeight: "500" },
  overCard: { backgroundColor: C.white, borderRadius: R.lg, padding: 16, marginBottom: 12, ...shadow },
  overHead: { flexDirection: "row", paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: C.border },
  overTitle: { fontSize: 17, fontWeight: "700", color: C.ink },
  overBowler: { fontSize: 14, color: C.muted, marginTop: 2 },
  overMeta: { fontSize: 13, color: C.muted, marginTop: 1 },
  overBalls: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
});
