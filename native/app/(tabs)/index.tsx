import { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Image } from "expo-image";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ChevronRight, CloudOff, Plus, Radio, Search, Trophy, UserRound } from "lucide-react-native";
import { useAuth } from "../../src/auth";
import { api } from "../../src/api";
import { isUploading, listMatches, onSyncChange, type StoredMatch } from "../../src/matches";
import { formatOvers, replay, type MatchState } from "../../src/shared/scoring-engine";
import { Button, Card, Header, SectionTitle } from "../../src/ui/kit";
import { C, R } from "../../src/theme";

interface Stats {
  matches: number;
  wins: number;
  catches: number;
  runs: number;
  ballsFaced: number;
  highScore: number;
  fours: number;
  sixes: number;
  fifties: number;
  hundreds: number;
  wickets: number;
  ballsBowled: number;
  runsConceded: number;
  maidens: number;
  bestWickets: number;
  bestRuns: number;
}
interface Me {
  id: string;
  name: string | null;
  playerCode: string | null;
  photo: string | null;
  stats: Stats | null;
}

const ME_CACHE = "innings.me";
const SEEN_LOGIN = "innings.seen-login";

function summary(m: StoredMatch): { state: MatchState | null; line: string; live: boolean } {
  try {
    const st = replay(m.setup, m.events);
    const inn = st.innings[st.currentInningsIndex];
    const bat = inn.battingTeamId === m.setup.teamA.id ? m.setup.teamA : m.setup.teamB;
    if (st.phase === "COMPLETED") return { state: st, line: st.result?.summary ?? "Finished", live: false };
    if (m.events.length === 0) return { state: st, line: "Not started", live: true };
    return { state: st, line: `${bat.shortName} ${inn.runs}/${inn.wickets} (${formatOvers(inn.legalBalls, m.setup.rules.ballsPerOver)})`, live: true };
  } catch {
    return { state: null, line: "Can't read this match", live: false };
  }
}

export default function Home() {
  const { session, signOut } = useAuth();
  const [me, setMe] = useState<Me | null>(null);
  const [matches, setMatches] = useState<StoredMatch[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [, bump] = useState(0);

  // First launch: offer sign-in once
  useEffect(() => {
    if (session) return;
    void AsyncStorage.getItem(SEEN_LOGIN).then((v) => {
      if (!v) {
        void AsyncStorage.setItem(SEEN_LOGIN, "1");
        router.push("/login");
      }
    });
  }, [session]);

  const loadMe = useCallback(async () => {
    if (!session) return setMe(null);
    const cached = await AsyncStorage.getItem(ME_CACHE).catch(() => null);
    if (cached) setMe(JSON.parse(cached) as Me);
    try {
      const fresh = await api<Me>("/api/native/me");
      setMe(fresh);
      void AsyncStorage.setItem(ME_CACHE, JSON.stringify(fresh));
    } catch (e) {
      if ((e as { status?: number }).status === 401) await signOut();
    }
  }, [session, signOut]);

  const loadMatches = useCallback(async () => setMatches(await listMatches()), []);

  useFocusEffect(
    useCallback(() => {
      void loadMatches();
      void loadMe();
    }, [loadMatches, loadMe]),
  );
  useEffect(() => onSyncChange(() => (bump((n) => n + 1), void loadMatches())), [loadMatches]);

  const firstName = (me?.name ?? session?.user.name ?? "").trim().split(/\s+/)[0] || null;
  const photo = me?.photo ?? session?.user.image ?? null;
  const s = me?.stats;
  const live = matches.filter((m) => summary(m).live);
  const done = matches.filter((m) => !summary(m).live);

  return (
    <View style={{ flex: 1, backgroundColor: C.canvas }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await Promise.all([loadMe(), loadMatches()]);
              setRefreshing(false);
            }}
          />
        }
      >
        <Header>
          <View style={st.topRow}>
            <Pressable style={st.profile} onPress={() => (session ? undefined : router.push("/login"))}>
              {photo ? <Image source={{ uri: photo }} style={st.avatar} /> : <View style={[st.avatar, st.avatarEmpty]}><UserRound color={C.purple} size={22} /></View>}
              <View style={{ flex: 1 }}>
                <Text style={st.hello}>{firstName ? `Hi, ${firstName}` : "Welcome"}</Text>
                <Text style={st.helloSub}>{me?.playerCode ? `Player ID ${me.playerCode}` : session ? "Innings" : "Tap to sign in"}</Text>
              </View>
            </Pressable>
            <Pressable hitSlop={10} onPress={() => router.push("/search")} style={st.searchBtn}>
              <Search color={C.purple} size={20} />
            </Pressable>
          </View>

          <View style={st.quick}>
            <Text style={st.quickTitle}>Quick match</Text>
            <Text style={st.quickSub}>Score ball by ball. Works without internet.</Text>
            <Button title="Start a match" kind="light" icon={<Plus color={C.purple} size={20} />} onPress={() => router.push("/new-match")} style={{ marginTop: 16, borderWidth: 0 }} />
          </View>
        </Header>

        <View style={{ paddingHorizontal: 16 }}>
          {live.length > 0 && (
            <>
              <SectionTitle>Continue scoring</SectionTitle>
              {live.map((m) => (
                <MatchRow key={m.setup.matchId} m={m} onPress={() => router.push(`/score/${m.setup.matchId}`)} />
              ))}
            </>
          )}

          {session ? (
            <>
              <SectionTitle>My stats</SectionTitle>
              {s && s.matches > 0 ? (
                <Card>
                  <View style={st.statRow}>
                    <Stat label="Matches" value={s.matches} />
                    <Stat label="Wins" value={s.wins} />
                    <Stat label="Catches" value={s.catches} />
                  </View>
                  <Text style={st.statGroup}>Batting</Text>
                  <View style={st.statRow}>
                    <Stat label="Runs" value={s.runs} big />
                    <Stat label="High score" value={s.highScore} />
                    <Stat label="Strike rate" value={s.ballsFaced ? ((s.runs * 100) / s.ballsFaced).toFixed(1) : "–"} />
                  </View>
                  <View style={st.statRow}>
                    <Stat label="4s" value={s.fours} />
                    <Stat label="6s" value={s.sixes} />
                    <Stat label="50s / 100s" value={`${s.fifties} / ${s.hundreds}`} />
                  </View>
                  <Text style={st.statGroup}>Bowling</Text>
                  <View style={st.statRow}>
                    <Stat label="Wickets" value={s.wickets} big />
                    <Stat label="Best" value={s.bestWickets ? `${s.bestWickets}/${s.bestRuns}` : "–"} />
                    <Stat label="Economy" value={s.ballsBowled ? ((s.runsConceded * 6) / s.ballsBowled).toFixed(2) : "–"} />
                  </View>
                  <View style={st.statRow}>
                    <Stat label="Overs" value={formatOvers(s.ballsBowled)} />
                    <Stat label="Maidens" value={s.maidens} />
                    <Stat label="Runs given" value={s.runsConceded} />
                  </View>
                </Card>
              ) : (
                <Card>
                  <Trophy color={C.gold} size={26} />
                  <Text style={st.emptyTitle}>No stats yet</Text>
                  <Text style={st.emptyText}>Play a match where you're added as a player, and your runs and wickets show up here.</Text>
                </Card>
              )}
            </>
          ) : (
            <>
              <SectionTitle>Your profile</SectionTitle>
              <Card>
                <Text style={st.emptyTitle}>Keep your career stats</Text>
                <Text style={st.emptyText}>Sign in so every run, wicket and catch is saved to your profile.</Text>
                <Button title="Sign in" kind="dark" onPress={() => router.push("/login")} style={{ marginTop: 14 }} />
              </Card>
            </>
          )}

          {done.length > 0 && (
            <>
              <SectionTitle>Finished on this phone</SectionTitle>
              {done.slice(0, 20).map((m) => (
                <MatchRow key={m.setup.matchId} m={m} onPress={() => router.push(`/scorecard/${m.setup.matchId}`)} />
              ))}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function Stat({ label, value, big }: { label: string; value: string | number; big?: boolean }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={[st.statValue, big && { fontSize: 26, color: C.greenDeep }]}>{value}</Text>
      <Text style={st.statLabel}>{label}</Text>
    </View>
  );
}

function MatchRow({ m, onPress }: { m: StoredMatch; onPress: () => void }) {
  const { line, live } = summary(m);
  const waiting = !m.synced && m.events.length > 0 && !m.handedOver;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [st.row, pressed && { opacity: 0.85 }]}>
      <View style={[st.rowDot, { backgroundColor: live ? C.red : C.green }]}>{live ? <Radio color={C.white} size={14} /> : <Trophy color={C.white} size={14} />}</View>
      <View style={{ flex: 1 }}>
        <Text style={st.rowTitle} numberOfLines={1}>
          {m.setup.teamA.name} vs {m.setup.teamB.name}
        </Text>
        <Text style={st.rowSub} numberOfLines={1}>
          {line}
        </Text>
      </View>
      {waiting && (
        <View style={st.pending}>
          <CloudOff color={C.muted} size={13} />
          <Text style={st.pendingText}>{isUploading(m.setup.matchId) ? "Uploading" : "Not uploaded"}</Text>
        </View>
      )}
      <ChevronRight color={C.faint} size={20} />
    </Pressable>
  );
}

const st = StyleSheet.create({
  topRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  profile: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.purpleSoft },
  searchBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.white, alignItems: "center", justifyContent: "center" },
  avatarEmpty: { alignItems: "center", justifyContent: "center" },
  hello: { color: C.ink, fontSize: 24, fontWeight: "900", letterSpacing: -0.5 },
  helloSub: { color: C.muted, fontSize: 13, marginTop: 1 },
  quick: { marginTop: 18, backgroundColor: C.purple, borderRadius: R.xl, padding: 20 },
  quickTitle: { color: C.white, fontSize: 26, fontWeight: "900", letterSpacing: -0.6 },
  quickSub: { color: "rgba(255,255,255,0.8)", fontSize: 14, marginTop: 4 },
  statRow: { flexDirection: "row", gap: 8, marginTop: 10 },
  statGroup: { marginTop: 16, fontSize: 12, fontWeight: "800", color: C.muted, textTransform: "uppercase", letterSpacing: 0.5 },
  statValue: { fontSize: 19, fontWeight: "800", color: C.ink },
  statLabel: { fontSize: 12, color: C.muted, marginTop: 1 },
  emptyTitle: { fontSize: 17, fontWeight: "800", color: C.ink, marginTop: 6 },
  emptyText: { fontSize: 14, color: C.muted, marginTop: 4, lineHeight: 20 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.white, borderRadius: R.md, padding: 14, marginBottom: 8 },
  rowDot: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  rowTitle: { fontSize: 15, fontWeight: "700", color: C.ink },
  rowSub: { fontSize: 13, color: C.muted, marginTop: 2 },
  pending: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: C.canvas, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 3 },
  pendingText: { fontSize: 11, color: C.muted, fontWeight: "600" },
});
