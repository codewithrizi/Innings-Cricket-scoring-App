import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import type { LiveCard } from "../types";
import { C, R, shadow } from "../theme";
import { Pill } from "./kit";

/** Feed card: both teams with scores, situation line and win probability. */
export default function MatchCard({ m }: { m: LiveCard }) {
  const s = m.summary;
  const live = m.status !== "COMPLETED";
  const line = s.result ?? (s.need ? `Need ${s.need.runs} in ${s.need.balls} balls` : s.status === "INNINGS_BREAK" ? "Innings break" : s.crr !== null ? `CRR ${s.crr.toFixed(2)}` : "Starting soon");
  const [a, b] = s.teams;
  const pa = a ? s.winProb?.[a.id] : undefined;
  return (
    <Pressable onPress={() => router.push(`/match/${m.id}`)} style={({ pressed }) => [st.card, pressed && { opacity: 0.9 }]}>
      <View style={st.top}>
        <Text style={st.title} numberOfLines={1}>
          {m.title}
        </Text>
        {live ? (
          <View style={st.live}>
            <View style={st.dot} />
            <Text style={st.liveText}>{s.status === "INNINGS_BREAK" ? "BREAK" : "LIVE"}</Text>
          </View>
        ) : (
          <Pill label="FINISHED" />
        )}
      </View>
      {[a, b].filter(Boolean).map((t) => (
        <View key={t!.id} style={st.team}>
          <View style={[st.badge, { backgroundColor: t!.color || C.purpleSoft }]}>
            <Text style={[st.badgeText, { color: t!.color ? C.white : C.purple }]}>{t!.short.slice(0, 3)}</Text>
          </View>
          <Text style={[st.teamName, s.battingTeamId === t!.id && { fontWeight: "800" }]} numberOfLines={1}>
            {t!.name}
          </Text>
          <Text style={st.teamScore}>
            {t!.runs !== null ? `${t!.runs}/${t!.wickets}` : "—"}
            {t!.overs ? <Text style={st.teamOv}>{`  (${t!.overs})`}</Text> : null}
          </Text>
        </View>
      ))}
      <Text style={[st.line, s.result && { color: C.purple }]} numberOfLines={1}>
        {line}
      </Text>
      {live && pa !== undefined && (
        <View style={st.prob}>
          <View style={[st.probA, { flex: Math.max(0.05, pa) }]} />
          <View style={[st.probB, { flex: Math.max(0.05, 1 - pa) }]} />
        </View>
      )}
    </Pressable>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: C.white, borderRadius: R.lg, padding: 16, marginBottom: 12, ...shadow },
  top: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  title: { flex: 1, fontSize: 12, color: C.muted, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase" },
  live: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: C.redSoft, borderRadius: R.pill, paddingHorizontal: 9, paddingVertical: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.red },
  liveText: { fontSize: 11, fontWeight: "800", color: C.red, letterSpacing: 1 },
  team: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 5 },
  badge: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  badgeText: { fontSize: 10, fontWeight: "900" },
  teamName: { flex: 1, fontSize: 16, color: C.ink, fontWeight: "600" },
  teamScore: { fontSize: 18, fontWeight: "900", color: C.ink },
  teamOv: { fontSize: 13, fontWeight: "500", color: C.muted },
  line: { marginTop: 8, fontSize: 13, color: C.ink2, fontWeight: "600" },
  prob: { flexDirection: "row", height: 4, borderRadius: 2, overflow: "hidden", marginTop: 10, gap: 3 },
  probA: { backgroundColor: C.purpleMid, borderRadius: 2 },
  probB: { backgroundColor: "#7DD3C0", borderRadius: 2 },
});
