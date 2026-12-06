import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Share2 } from "lucide-react-native";
import { api, SERVER } from "../../src/api";
import { takeOver } from "../../src/matches";
import { AdBanner } from "../../src/ads";
import { replay, scoreboard, formatOvers, type MatchSetup, type ScoringEvent, type InningsState } from "../../src/shared/scoring-engine";
import { BallByBall, InningsCard, teamName } from "../../src/ui/ScorecardViews";
import { BallCircle, Button, Caps, ErrorText, Header, Pill, RoundButton, Segmented } from "../../src/ui/kit";
import { C, R, shadow } from "../../src/theme";

interface LiveData {
  setup: MatchSetup;
  events: ScoringEvent[];
  sentAt: number;
  tournament: { id: string; title: string } | null;
}

/** Follow any match live (spectator view): info, scoreboard, ball by ball. Refreshes every 8 seconds. */
export default function LiveMatch() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [data, setData] = useState<LiveData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState(0);
  const [inn, setInn] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [taking, setTaking] = useState(false);
  const [takeErr, setTakeErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api<LiveData>(`/api/live/${encodeURIComponent(id)}`));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load the match");
    }
  }, [id]);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 8000);
    return () => clearInterval(t);
  }, [load]);

  const state = useMemo(() => {
    if (!data) return null;
    try {
      return replay(data.setup, data.events);
    } catch {
      return null;
    }
  }, [data]);

  if (!data || !state)
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Header title="Match" back />
        {error ? <Text style={{ padding: 20, color: C.muted, textAlign: "center" }}>{error}</Text> : <ActivityIndicator style={{ marginTop: 40 }} color={C.purple} />}
      </View>
    );

  const sb = scoreboard(state);
  const cur = state.innings[state.currentInningsIndex];
  const bpo = state.setup.rules.ballsPerOver;
  const played = state.innings.filter((i) => i.balls.length > 0 || Object.keys(i.batters).length > 0);
  const sel: InningsState | undefined = played[inn ?? played.length - 1];
  const done = state.phase === "COMPLETED";
  const pship = sb.partnership;
  const sShare = sb.striker && pship.runs ? Math.round(((sb.striker.runs || 0) / Math.max(1, pship.runs)) * 100) : 50;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header
        back
        title={data.tournament?.title ?? state.setup.title}
        right={
          <RoundButton onPress={() => void Share.share({ message: `${state.setup.teamA.name} vs ${state.setup.teamB.name} live on Innings: ${SERVER}/match/${id}` })}>
            <Share2 color={C.purple} size={19} />
          </RoundButton>
        }
      >
        <View style={{ marginTop: 10 }}>
          <Segmented options={["Info", "Scoreboard", "Ball by ball"]} value={tab} onChange={setTab} />
        </View>
      </Header>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => (setRefreshing(true), await load(), setRefreshing(false))} />}>
        {/* Score card */}
        <View style={st.card}>
          <View style={st.row}>
            <View style={st.innBadge}>
              <Text style={st.innText}>{cur.isSuperOver ? "SUPER OVER" : `INN ${state.currentInningsIndex + 1}`}</Text>
            </View>
            <Text style={st.meta}>{sb.maxOvers} OV</Text>
            <View style={{ flex: 1 }} />
            {done ? <Pill label="FINISHED" tone="purple" /> : <Pill label="● LIVE" tone="red" />}
          </View>
          <View style={[st.row, { alignItems: "flex-end", marginTop: 8 }]}>
            <Text style={st.score}>
              {sb.runs}
              <Text style={{ color: C.faint }}>/{sb.wickets}</Text>
            </Text>
            <View style={{ flex: 1 }} />
            <View style={{ alignItems: "flex-end" }}>
              <Text style={st.meta}>({sb.overs})</Text>
              <Text style={st.batTeam}>{sb.battingTeam.shortName}</Text>
              <Caps>Batting</Caps>
            </View>
          </View>
          <View style={st.pills}>
            {sb.crr > 0 && <Pill label="CRR" value={sb.crr.toFixed(2)} tone="blue" />}
            {sb.required && !done && <Pill label="NEED" value={`${sb.required.runs} in ${sb.required.balls}`} tone="purple" />}
          </View>
          <View style={st.rule} />
          {state.innings.map((i, n) =>
            i.balls.length || Object.keys(i.batters).length ? (
              <View key={n} style={st.innRow}>
                <Text style={st.innTeam}>{teamName(state, i.battingTeamId, true)}</Text>
                <Text style={st.innScore}>
                  {i.runs}/{i.wickets} ({formatOvers(i.legalBalls, bpo)})
                </Text>
              </View>
            ) : null,
          )}
          {state.result && <Text style={st.result}>{state.result.summary}</Text>}
        </View>
        {done && <Button title="Player of the Match poster" kind="dark" onPress={() => router.push(`/poster/award?match=${id}`)} style={{ marginTop: 12 }} />}

        {!done && (
          <>
            <Button
              title="Score this match on my phone"
              kind="light"
              loading={taking}
              onPress={async () => {
                setTaking(true);
                setTakeErr(null);
                const r = await takeOver(id);
                setTaking(false);
                if (r.ok) router.replace(`/score/${id}`);
                else setTakeErr(r.error);
              }}
              style={{ marginTop: 12 }}
            />
            <ErrorText>{takeErr}</ErrorText>
          </>
        )}

        {tab === 0 && !done && (
          <>
            <Caps style={st.block}>Batting</Caps>
            <View style={st.card}>
              <View style={st.batRow}>
                {[sb.striker, sb.nonStriker].filter(Boolean).map((b, i) => (
                  <View key={b!.id} style={{ flex: 1 }}>
                    <Text style={st.bName} numberOfLines={1}>
                      {b!.name}
                      {i === 0 ? " •" : ""}
                    </Text>
                    <Text style={st.bRuns}>
                      {b!.runs} <Text style={st.bBalls}>({b!.balls})</Text>
                    </Text>
                    <Text style={st.bSub}>
                      {b!.fours}×4 · {b!.sixes}×6 · SR {b!.balls ? Math.round((b!.runs * 100) / b!.balls) : 0}
                    </Text>
                  </View>
                ))}
              </View>
              <View style={st.pRow}>
                <Text style={st.pText}>
                  PARTNERSHIP <Text style={{ color: C.ink, fontWeight: "800" }}>{pship.runs}</Text> ({pship.balls})
                </Text>
              </View>
              <View style={st.pBar}>
                <View style={{ flex: sShare, backgroundColor: C.purpleMid, borderRadius: 3 }} />
                <View style={{ flex: Math.max(1, 100 - sShare), backgroundColor: "#7DD3C0", borderRadius: 3 }} />
              </View>
            </View>

            <Caps style={st.block}>Bowling</Caps>
            <View style={st.card}>
              <View style={st.row}>
                <View style={{ flex: 1 }}>
                  <Text style={st.bName}>{sb.bowler?.name ?? "—"}</Text>
                  <Text style={st.bSub}>Econ {sb.bowler && sb.bowler.legalBalls ? ((sb.bowler.runs * bpo) / sb.bowler.legalBalls).toFixed(2) : "0.00"}</Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={st.bRuns}>{sb.bowler ? `${sb.bowler.wickets}/${sb.bowler.runs}` : "0/0"}</Text>
                  <Text style={st.bSub}>
                    {sb.bowler ? formatOvers(sb.bowler.legalBalls, bpo) : "0"} ov · {sb.bowler?.maidens ?? 0} mdn
                  </Text>
                </View>
              </View>
              <View style={st.rule} />
              <Caps>This over · {sb.thisOver.reduce((n, b) => n + b.totalRuns, 0)} runs</Caps>
              <View style={st.over}>
                {sb.thisOver.map((b) => (
                  <BallCircle key={b.sequence} b={b} />
                ))}
              </View>
            </View>
          </>
        )}

        {(tab === 1 || tab === 2 || (tab === 0 && done)) && (
          <>
            {played.length > 1 && (
              <View style={{ marginTop: 16 }}>
                <Segmented options={played.map((i) => `${teamName(state, i.battingTeamId, true)} Inn`)} value={inn ?? played.length - 1} onChange={setInn} />
              </View>
            )}
            <View style={{ marginTop: 12 }}>{sel && (tab === 2 ? <BallByBall state={state} inn={sel} /> : <InningsCard state={state} inn={sel} title={`${teamName(state, sel.battingTeamId, true)} Inn`} />)}</View>
          </>
        )}
      </ScrollView>
      <AdBanner />
    </View>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: C.white, borderRadius: R.lg, padding: 16, ...shadow },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  innBadge: { backgroundColor: C.black, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
  innText: { color: C.white, fontWeight: "800", fontSize: 11, letterSpacing: 0.6 },
  meta: { color: C.muted, fontSize: 12, fontWeight: "600", letterSpacing: 0.8 },
  score: { fontSize: 54, fontWeight: "900", color: C.ink, letterSpacing: -2 },
  batTeam: { fontSize: 17, fontWeight: "800", color: C.ink, marginTop: 2 },
  pills: { flexDirection: "row", gap: 8, flexWrap: "wrap", marginTop: 6 },
  rule: { height: 1, backgroundColor: C.border, marginVertical: 12 },
  innRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  innTeam: { color: C.muted, fontSize: 14, fontWeight: "600" },
  innScore: { color: C.ink2, fontSize: 14, fontWeight: "600" },
  result: { marginTop: 10, color: C.purple, fontWeight: "800", fontSize: 15 },
  block: { marginTop: 22, marginBottom: 10, marginLeft: 4 },
  batRow: { flexDirection: "row", gap: 14 },
  bName: { fontSize: 15, fontWeight: "700", color: C.ink },
  bRuns: { fontSize: 28, fontWeight: "900", color: C.ink, marginTop: 2 },
  bBalls: { fontSize: 14, fontWeight: "500", color: C.muted },
  bSub: { fontSize: 12, color: C.muted, marginTop: 2 },
  pRow: { marginTop: 14 },
  pText: { fontSize: 11, color: C.muted, fontWeight: "700", letterSpacing: 1 },
  pBar: { flexDirection: "row", height: 6, gap: 3, marginTop: 6 },
  over: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
});
