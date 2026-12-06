import { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { CalendarClock, Plus, Radio } from "lucide-react-native";
import { api } from "../../src/api";
import { listMatches, type StoredMatch } from "../../src/matches";
import { formatOvers, replay } from "../../src/shared/scoring-engine";
import type { FeedGroup, UpcomingFixture } from "../../src/types";
import MatchCard from "../../src/ui/MatchCard";
import { Caps, Empty, Header, RoundButton, Segmented } from "../../src/ui/kit";
import { C, R, shadow } from "../../src/theme";

const CACHE = "innings.feed";

export default function Matches() {
  const [tab, setTab] = useState(0);
  const [groups, setGroups] = useState<FeedGroup[] | null>(null);
  const [upcoming, setUpcoming] = useState<UpcomingFixture[]>([]);
  const [mine, setMine] = useState<StoredMatch[]>([]);
  const [offline, setOffline] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setMine(await listMatches());
    try {
      const r = await api<{ groups: FeedGroup[]; upcoming: UpcomingFixture[] }>("/api/native/feed");
      setGroups(r.groups);
      setUpcoming(r.upcoming);
      setOffline(false);
      void AsyncStorage.setItem(CACHE, JSON.stringify(r));
    } catch {
      setOffline(true);
      const c = await AsyncStorage.getItem(CACHE).catch(() => null);
      if (c) {
        const r = JSON.parse(c) as { groups: FeedGroup[]; upcoming: UpcomingFixture[] };
        setGroups(r.groups);
        setUpcoming(r.upcoming);
      } else setGroups([]);
    }
  }, []);

  useFocusEffect(useCallback(() => void load(), [load]));
  useEffect(() => {
    const t = setInterval(() => void load(), 20000);
    return () => clearInterval(t);
  }, [load]);

  const live = (groups ?? []).map((g) => ({ ...g, matches: g.matches.filter((m) => m.status !== "COMPLETED") })).filter((g) => g.matches.length);
  const past = (groups ?? []).map((g) => ({ ...g, matches: g.matches.filter((m) => m.status === "COMPLETED") })).filter((g) => g.matches.length);
  const shown = tab === 0 ? live : past;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header
        large
        title="Matches"
        subtitle={offline ? "Offline: showing last saved" : "Live, past and upcoming"}
        right={
          <RoundButton onPress={() => router.push("/new-match")}>
            <Plus color={C.purple} size={22} />
          </RoundButton>
        }
      >
        <View style={{ marginTop: 14 }}>
          <Segmented options={["Live", "Past", "Upcoming", "My phone"]} value={tab} onChange={setTab} />
        </View>
      </Header>
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 30 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => (setRefreshing(true), await load(), setRefreshing(false))} />}
      >
        {tab < 2 &&
          (shown.length === 0 ? (
            <Empty icon={<Radio color={C.faint} size={34} />} title={tab === 0 ? "No live matches right now" : "No finished matches in the last 3 days"} text="Start a quick match and it shows up here for everyone." />
          ) : (
            shown.map((g) => (
              <View key={g.key} style={{ marginBottom: 6 }}>
                <Pressable disabled={!g.href} onPress={() => g.key !== "quick" && router.push(`/tournament/${g.key}`)} style={st.groupHead}>
                  <Caps style={g.mine ? { color: C.purple } : undefined}>{g.title}</Caps>
                  {g.key !== "quick" && <Text style={st.link}>Points table</Text>}
                </Pressable>
                {g.matches.map((m) => (
                  <MatchCard key={m.id} m={m} />
                ))}
              </View>
            ))
          ))}

        {tab === 2 &&
          (upcoming.length === 0 ? (
            <Empty icon={<CalendarClock color={C.faint} size={34} />} title="No upcoming fixtures" text="Fixtures from published tournaments show up here." />
          ) : (
            upcoming.map((f) => (
              <Pressable key={f.id} onPress={() => router.push(`/tournament/${f.tournamentId}`)} style={st.fix}>
                <Caps style={{ marginBottom: 8 }}>
                  {f.tournament}
                  {f.matchNumber ? ` · MATCH ${f.matchNumber}` : ""}
                </Caps>
                <Text style={st.fixTeams}>
                  {f.home.name} <Text style={{ color: C.muted }}>vs</Text> {f.away.name}
                </Text>
                <Text style={st.fixMeta}>
                  {f.scheduledAt ? new Date(f.scheduledAt).toLocaleString([], { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "Date not set"}
                  {f.venue ? ` · ${f.venue}` : ""}
                </Text>
              </Pressable>
            ))
          ))}

        {tab === 3 &&
          (mine.length === 0 ? (
            <Empty title="No matches on this phone" text="Matches you score here are saved on the phone and upload when online." />
          ) : (
            mine.map((m) => {
              let line = "";
              let done = false;
              try {
                const s = replay(m.setup, m.events);
                const inn = s.innings[s.currentInningsIndex];
                done = s.phase === "COMPLETED";
                line = done ? s.result?.summary ?? "" : m.events.length ? `${inn.runs}/${inn.wickets} (${formatOvers(inn.legalBalls, m.setup.rules.ballsPerOver)})` : "Not started";
              } catch {
                line = "Can't read this match";
              }
              return (
                <Pressable key={m.setup.matchId} onPress={() => router.push(done ? `/scorecard/${m.setup.matchId}` : `/score/${m.setup.matchId}`)} style={st.fix}>
                  <Text style={st.fixTeams}>
                    {m.setup.teamA.name} <Text style={{ color: C.muted }}>vs</Text> {m.setup.teamB.name}
                  </Text>
                  <Text style={st.fixMeta}>
                    {line}
                    {!m.synced && m.events.length ? "  ·  not uploaded yet" : ""}
                  </Text>
                </Pressable>
              );
            })
          ))}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  groupHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10, marginTop: 6, paddingHorizontal: 4 },
  link: { color: C.purple, fontSize: 13, fontWeight: "700" },
  fix: { backgroundColor: C.white, borderRadius: R.lg, padding: 16, marginBottom: 12, ...shadow },
  fixTeams: { fontSize: 17, fontWeight: "800", color: C.ink },
  fixMeta: { fontSize: 13, color: C.muted, marginTop: 4 },
});
