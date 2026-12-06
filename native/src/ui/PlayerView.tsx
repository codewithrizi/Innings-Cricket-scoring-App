import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { formatOvers } from "../shared/scoring-engine";
import { Caps, Pill } from "./kit";
import { Avatar, Row, StatBox, TeamBadge } from "./bits";
import { C, R, shadow } from "../theme";

export interface PlayerData {
  id: string;
  playerCode: string | null;
  displayId: string;
  name: string | null;
  city: string | null;
  photo: string | null;
  playingRole: string | null;
  battingStyle: string | null;
  bowlingStyle: string | null;
  self: boolean;
  phone: string | null;
  stats: Record<string, number> | null;
  teams: { id: string; name: string; shortName: string; primaryColor: string; logoUrl: string | null }[];
  badges: { id: string; icon: string; title: string; desc: string; earned: boolean; progress: number; have: string }[] | null;
  missions: { stat: string; icon: string; title: string; unit: string; have: number; next: { target: number; tier: string; progress: number; left: number } | null }[] | null;
  records: Record<string, unknown> | null;
}

const ROLE: Record<string, string> = { BATTER: "Batter", BOWLER: "Bowler", ALL_ROUNDER: "All-rounder", WICKET_KEEPER: "Wicket-keeper" };

/** Player header, career numbers and teams (used by Profile and other players' pages). */
export default function PlayerView({ p }: { p: PlayerData }) {
  const s = p.stats ?? {};
  const n = (k: string) => s[k] ?? 0;
  const sr = n("ballsFaced") ? ((n("runs") * 100) / n("ballsFaced")).toFixed(1) : "–";
  const avg = n("innings") - n("notOuts") > 0 ? (n("runs") / (n("innings") - n("notOuts"))).toFixed(1) : "–";
  const econ = n("ballsBowled") ? ((n("runsConceded") * 6) / n("ballsBowled")).toFixed(2) : "–";
  return (
    <>
      <View style={st.hero}>
        <Avatar uri={p.photo} name={p.name} size={84} />
        <View style={{ flex: 1 }}>
          <Text style={st.name}>{p.name ?? "Player"}</Text>
          <Text style={st.id}>{p.displayId}</Text>
          <View style={{ flexDirection: "row", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
            {p.playingRole && <Pill label={ROLE[p.playingRole] ?? p.playingRole} tone="purple" />}
            {p.city && <Pill label={p.city} />}
          </View>
        </View>
      </View>

      <View style={st.row}>
        <StatBox label="Matches" value={n("matches")} />
        <StatBox label="Wins" value={n("wins")} />
        <StatBox label="Catches" value={n("catches")} />
      </View>

      <Caps style={st.block}>Batting</Caps>
      <View style={st.card}>
        <View style={st.big}>
          <Text style={st.bigVal}>{n("runs")}</Text>
          <Text style={st.bigLabel}>runs</Text>
        </View>
        <View style={st.grid}>
          <Cell l="Innings" v={n("innings")} />
          <Cell l="High score" v={n("highScore")} />
          <Cell l="Average" v={avg} />
          <Cell l="Strike rate" v={sr} />
          <Cell l="4s" v={n("fours")} />
          <Cell l="6s" v={n("sixes")} />
          <Cell l="50s" v={n("fifties")} />
          <Cell l="100s" v={n("hundreds")} />
          <Cell l="Ducks" v={n("ducks")} />
        </View>
      </View>

      <Caps style={st.block}>Bowling</Caps>
      <View style={st.card}>
        <View style={st.big}>
          <Text style={st.bigVal}>{n("wickets")}</Text>
          <Text style={st.bigLabel}>wickets</Text>
        </View>
        <View style={st.grid}>
          <Cell l="Overs" v={formatOvers(n("ballsBowled"))} />
          <Cell l="Best" v={n("bestWickets") ? `${n("bestWickets")}/${n("bestRuns")}` : "–"} />
          <Cell l="Economy" v={econ} />
          <Cell l="Maidens" v={n("maidens")} />
          <Cell l="Runs given" v={n("runsConceded")} />
          <Cell l="Run outs" v={n("runOuts")} />
        </View>
      </View>

      {p.missions && p.missions.length > 0 && (
        <>
          <Caps style={st.block}>Missions</Caps>
          <View style={st.card}>
            {p.missions.map((m, i) => (
              <View key={m.stat} style={[i > 0 && st.line, { paddingVertical: 10 }]}>
                <View style={st.mRow}>
                  <Text style={st.mTitle}>
                    {m.icon} {m.title}
                  </Text>
                  <Text style={st.mHave}>{m.next ? `${m.have} / ${m.next.target} ${m.unit}` : "All done"}</Text>
                </View>
                {m.next && (
                  <View style={st.bar}>
                    <View style={[st.barFill, { width: `${Math.round(Math.min(1, m.next.progress) * 100)}%` }]} />
                  </View>
                )}
              </View>
            ))}
          </View>
        </>
      )}

      {p.badges && p.badges.filter((b) => b.earned !== false).length > 0 && (
        <>
          <Caps style={st.block}>Badges</Caps>
          <View style={[st.card, { flexDirection: "row", flexWrap: "wrap", gap: 8 }]}>
            {p.badges
              .filter((b) => b.earned !== false)
              .map((b) => (
                <Pill key={b.id} label={`${b.icon} ${b.title}`} tone="purple" />
              ))}
          </View>
        </>
      )}

      {p.teams.length > 0 && (
        <>
          <Caps style={st.block}>Teams</Caps>
          {p.teams.map((t) => (
            <Row key={t.id} left={<TeamBadge name={t.name} short={t.shortName} logo={t.logoUrl} color={t.primaryColor} />} title={t.name} onPress={() => router.push(`/squad/${t.id}`)} />
          ))}
        </>
      )}
    </>
  );
}

function Cell({ l, v }: { l: string; v: string | number }) {
  return (
    <View style={st.cell}>
      <Text style={st.cellV}>{v}</Text>
      <Text style={st.cellL}>{l}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  hero: { flexDirection: "row", alignItems: "center", gap: 16, marginTop: 4 },
  name: { fontSize: 26, fontWeight: "900", color: C.ink, letterSpacing: -0.6 },
  id: { fontSize: 14, color: C.purple, fontWeight: "700", marginTop: 2 },
  row: { flexDirection: "row", gap: 10, marginTop: 18 },
  block: { marginTop: 22, marginBottom: 10, marginLeft: 4 },
  card: { backgroundColor: C.white, borderRadius: R.lg, padding: 16, ...shadow },
  big: { flexDirection: "row", alignItems: "baseline", gap: 8, marginBottom: 6 },
  bigVal: { fontSize: 44, fontWeight: "900", color: C.purple, letterSpacing: -1.5 },
  bigLabel: { fontSize: 15, color: C.muted, fontWeight: "600" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: "33.33%", paddingVertical: 8 },
  cellV: { fontSize: 18, fontWeight: "800", color: C.ink },
  cellL: { fontSize: 12, color: C.muted, marginTop: 1 },
  mRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  mHave: { fontSize: 13, color: C.muted, fontWeight: "600" },
  bar: { height: 6, borderRadius: 3, backgroundColor: C.purpleSoft, marginTop: 8, overflow: "hidden" },
  barFill: { height: 6, borderRadius: 3, backgroundColor: C.purple },
  mTitle: { flex: 1, fontSize: 14, fontWeight: "600", color: C.ink },
  line: { borderTopWidth: 1, borderTopColor: C.border },
});
