import { useState } from "react";
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { CalendarDays, MapPin, Play, Settings2 } from "lucide-react-native";
import { useApi } from "../../src/useApi";
import { action } from "../../src/api";
import type { LiveSummary } from "../../src/types";
import { Button, Caps, Empty, ErrorText, Header, Pill, RoundButton, Segmented } from "../../src/ui/kit";
import { Row, TeamBadge } from "../../src/ui/bits";
import { C, R, shadow } from "../../src/theme";

interface Team {
  id: string;
  name: string;
  shortName: string;
  logoUrl: string | null;
  color: string;
  status: string;
  captain: string | null;
  squad: { id: string; name: string; role: string; userId: string | null }[];
}
interface Fixture {
  id: string;
  number: number | null;
  name: string;
  stage: string;
  status: string;
  scheduledAt: string | null;
  venue: string | null;
  home: { id: string; name: string; short: string } | null;
  away: { id: string; name: string; short: string } | null;
  result: string | null;
  canScore: boolean;
  live: { id: string; status: string; summary: LiveSummary } | null;
}
interface PtsRow {
  teamId: string;
  name: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  noResult: number;
  points: number;
  nrr: number;
  form: string[];
}
interface StatsCat {
  id: string;
  title: string;
  group: string;
  rows: { key: string; name: string; team: string; value: string; detail: string }[];
}
interface Data {
  id: string;
  title: string;
  city: string;
  venue: string | null;
  status: string;
  format: string;
  oversPerInnings: number;
  playersPerSide: number;
  startDate: string | null;
  isHead: boolean;
  myTeamIds: string[];
  registration: { on: boolean; state: { open: boolean; reason: string | null } | null; entryFee: number | null };
  teams: Team[];
  matches: Fixture[];
  tables: { name: string; rows: PtsRow[] }[];
  stats?: { stats: { categories: StatsCat[] } } | null;
}

const TABS = ["Matches", "Table", "Teams", "Stats"];

export default function Tournament() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [tab, setTab] = useState(0);
  const { data, error, reload } = useApi<Data>(`/api/native/tournament/${id}${tab === 3 ? "?stats=1" : ""}`, { every: 30000 });
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const run = async (label: string, name: string, ...args: unknown[]) => {
    setBusy(label);
    setErr(null);
    try {
      const r = await action<{ error?: string } | null>(name, ...args);
      if (r.result && typeof r.result === "object" && "error" in r.result && r.result.error) setErr(r.result.error);
      await reload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong");
    }
    setBusy(null);
  };

  if (!data)
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Header title="Tournament" back />
        {error ? <Empty title={error} /> : null}
      </View>
    );

  const approved = data.teams.filter((t) => t.status === "APPROVED");
  const pending = data.teams.filter((t) => t.status === "SUBMITTED");
  const byStage = new Map<string, Fixture[]>();
  for (const m of data.matches) byStage.set(m.stage, [...(byStage.get(m.stage) ?? []), m]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header
        back
        title={data.title}
        subtitle={data.city}
        right={
          data.isHead ? (
            <RoundButton onPress={() => router.push(`/tournament/manage/${id}`)}>
              <Settings2 color={C.purple} size={20} />
            </RoundButton>
          ) : undefined
        }
      >
        <View style={{ marginTop: 10 }}>
          <Segmented options={TABS} value={tab} onChange={setTab} />
        </View>
      </Header>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => (setRefreshing(true), await reload(), setRefreshing(false))} />}>
        <View style={st.info}>
          <View style={st.infoItem}>
            <MapPin color={C.muted} size={14} />
            <Text style={st.infoText}>{data.venue || data.city}</Text>
          </View>
          {data.startDate && (
            <View style={st.infoItem}>
              <CalendarDays color={C.muted} size={14} />
              <Text style={st.infoText}>{new Date(data.startDate).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" })}</Text>
            </View>
          )}
          <Pill label={`${data.oversPerInnings} OV`} />
          <Pill label={`${approved.length} TEAMS`} tone="purple" />
        </View>

        {data.isHead && data.status === "DRAFT" && (
          <View style={st.adminCard}>
            <Text style={st.adminTitle}>Not published yet</Text>
            <Text style={st.adminText}>Only you and the captains can see it. Publish when the teams are in.</Text>
            <Button title="Publish tournament" loading={busy === "publish"} onPress={() => void run("publish", "main.publishTournament", id)} style={{ marginTop: 12 }} />
          </View>
        )}
        {data.isHead && approved.length >= 2 && data.matches.length === 0 && (
          <View style={st.adminCard}>
            <Text style={st.adminTitle}>Make the fixtures</Text>
            <Text style={st.adminText}>Innings makes every match for the format you chose.</Text>
            <Button title="Generate fixtures" loading={busy === "fix"} onPress={() => Alert.alert("Generate fixtures?", "Every match will be created now.", [{ text: "Cancel", style: "cancel" }, { text: "Generate", onPress: () => void run("fix", "main.generateFixtures", id) }])} style={{ marginTop: 12 }} />
          </View>
        )}
        {data.isHead && (
          <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
            <Button title="Poster" small kind="light" onPress={() => router.push(`/poster/event?t=${id}`)} style={{ flex: 1 }} />
            <Button title="Awards" small kind="light" onPress={() => router.push(`/poster/award?t=${id}`)} style={{ flex: 1 }} />
            <Button title="Format" small kind="light" onPress={() => router.push(`/poster/format?t=${id}`)} style={{ flex: 1 }} />
            <Button title="Certificates" small kind="light" onPress={() => router.push(`/poster/certificate?t=${id}`)} style={{ flex: 1.3 }} />
          </View>
        )}
        <ErrorText>{err}</ErrorText>

        {tab === 0 &&
          (data.matches.length === 0 ? (
            <Empty title="No fixtures yet" text={data.isHead ? "Add teams, then generate the fixtures." : "The organiser hasn't made the fixtures yet."} />
          ) : (
            [...byStage.entries()].map(([stage, list]) => (
              <View key={stage}>
                <Caps style={st.block}>{stage === "LEAGUE" ? "League" : stage === "GROUP" ? "Group stage" : stage === "FRIENDLY" ? "Matches" : "Playoffs"}</Caps>
                {list.map((m) => (
                  <FixtureCard key={m.id} m={m} head={data.isHead} tid={id} />
                ))}
              </View>
            ))
          ))}

        {tab === 1 &&
          (data.tables.length === 0 ? (
            <Empty title="No points table" text="Knockout tournaments have a bracket instead." />
          ) : (
            data.tables.map((t) => (
              <View key={t.name} style={[st.card, { marginBottom: 14 }]}>
                <Text style={st.cardTitle}>{t.name}</Text>
                <View style={st.tRow}>
                  <Text style={[st.tTeam, st.tHead]}>Team</Text>
                  {["P", "W", "L", "NRR", "Pts"].map((h) => (
                    <Text key={h} style={[h === "NRR" ? st.tWide : st.tNum, st.tHead]}>
                      {h}
                    </Text>
                  ))}
                </View>
                {t.rows.map((r, i) => (
                  <View key={r.teamId} style={[st.tRow, st.tLine]}>
                    <Text style={[st.tTeam, { fontWeight: "700", color: C.ink }]} numberOfLines={1}>
                      {i + 1}. {r.name}
                    </Text>
                    <Text style={st.tNum}>{r.played}</Text>
                    <Text style={st.tNum}>{r.won}</Text>
                    <Text style={st.tNum}>{r.lost}</Text>
                    <Text style={st.tWide}>{(r.nrr >= 0 ? "+" : "") + r.nrr.toFixed(3)}</Text>
                    <Text style={[st.tNum, { fontWeight: "900", color: C.purple }]}>{r.points}</Text>
                  </View>
                ))}
              </View>
            ))
          ))}

        {tab === 2 && (
          <>
            {data.registration.on && data.registration.state?.open && !data.isHead && <Button title="Register your team" onPress={() => router.push(`/tournament/register/${id}`)} style={{ marginBottom: 12 }} />}
            {approved.map((t) => (
              <Row key={t.id} left={<TeamBadge name={t.name} short={t.shortName} logo={t.logoUrl} color={t.color} />} title={t.name} sub={`${t.squad.length} players${t.captain ? ` · Captain ${t.captain}` : ""}`} onPress={() => router.push(`/entry/${t.id}`)} />
            ))}
            {data.isHead && pending.length > 0 && (
              <>
                <Caps style={st.block}>Waiting for approval</Caps>
                {pending.map((t) => (
                  <Row key={t.id} left={<TeamBadge name={t.name} short={t.shortName} logo={t.logoUrl} color={t.color} />} title={t.name} sub="Tap to review" onPress={() => router.push(`/entry/${t.id}`)} />
                ))}
              </>
            )}
            {approved.length === 0 && <Empty title="No teams yet" />}
          </>
        )}

        {tab === 3 &&
          (!data.stats ? (
            <Empty title="Loading stats…" />
          ) : data.stats.stats.categories.filter((c) => c.rows.length).length === 0 ? (
            <Empty title="No stats yet" text="Stats appear once matches are scored." />
          ) : (
            data.stats.stats.categories
              .filter((c) => c.rows.length)
              .map((c) => (
                <View key={c.id} style={[st.card, { marginBottom: 12 }]}>
                  <Caps>{c.group}</Caps>
                  <Text style={st.cardTitle}>{c.title}</Text>
                  {c.rows.slice(0, 5).map((r, i) => (
                    <View key={r.key} style={[st.sRow, i > 0 && st.tLine]}>
                      <Text style={st.sRank}>{i + 1}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={st.sName}>{r.name}</Text>
                        <Text style={st.sTeam}>
                          {r.team} · {r.detail}
                        </Text>
                      </View>
                      <Text style={[st.sValue, i === 0 && { color: C.purple }]}>{r.value}</Text>
                    </View>
                  ))}
                </View>
              ))
          ))}
      </ScrollView>
    </View>
  );
}

function FixtureCard({ m, head, tid }: { m: Fixture; head?: boolean; tid?: string }) {
  const live = m.live && m.live.status !== "COMPLETED";
  const s = m.live?.summary;
  const score = (teamName?: string) => {
    const t = s?.teams.find((x) => x.name === teamName);
    return t && t.runs !== null ? `${t.runs}/${t.wickets} (${t.overs})` : "";
  };
  return (
    <Pressable onLongPress={head ? () => router.push(`/fixture/edit?id=${m.id}&t=${tid}`) : undefined} onPress={() => (m.live ? router.push(`/match/${m.live.id}`) : m.canScore ? router.push(`/fixture/${m.id}`) : head ? router.push(`/fixture/edit?id=${m.id}&t=${tid}`) : undefined)} style={({ pressed }) => [st.fix, pressed && { opacity: 0.9 }]}>
      <View style={st.fixTop}>
        <Caps>{m.name}</Caps>
        {live ? <Pill label="● LIVE" tone="red" /> : m.status === "COMPLETED" ? <Pill label="DONE" /> : m.scheduledAt ? <Text style={st.fixDate}>{new Date(m.scheduledAt).toLocaleString([], { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</Text> : null}
      </View>
      {[m.home, m.away].map((t, i) => (
        <View key={i} style={st.fixTeam}>
          <Text style={st.fixName} numberOfLines={1}>
            {t?.name ?? "To be decided"}
          </Text>
          <Text style={st.fixScore}>{score(t?.name)}</Text>
        </View>
      ))}
      {(m.result || s?.result) && <Text style={st.fixResult}>{m.result || s?.result}</Text>}
      {head && <Text style={st.fixHint}>Long-press to edit or reset</Text>}
      {!m.live && m.canScore && m.status !== "COMPLETED" && (
        <View style={st.scoreBtn}>
          <Play color={C.white} size={14} />
          <Text style={st.scoreText}>Score this match</Text>
        </View>
      )}
    </Pressable>
  );
}

const st = StyleSheet.create({
  info: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10, marginBottom: 6 },
  infoItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  infoText: { color: C.muted, fontSize: 13, fontWeight: "600" },
  adminCard: { backgroundColor: C.purpleSoft, borderRadius: R.lg, padding: 16, marginTop: 12 },
  adminTitle: { fontSize: 16, fontWeight: "800", color: C.purpleDeep },
  adminText: { fontSize: 13, color: C.ink2, marginTop: 3 },
  block: { marginTop: 20, marginBottom: 10, marginLeft: 4 },
  card: { backgroundColor: C.white, borderRadius: R.lg, padding: 14, ...shadow },
  cardTitle: { fontSize: 18, fontWeight: "800", color: C.ink, marginBottom: 8, marginTop: 2 },
  tRow: { flexDirection: "row", alignItems: "center", paddingVertical: 9 },
  tLine: { borderTopWidth: 1, borderTopColor: C.border },
  tHead: { fontSize: 12, color: C.muted, fontWeight: "700" },
  tTeam: { flex: 1, fontSize: 14, color: C.ink2, paddingRight: 6 },
  tNum: { width: 30, textAlign: "center", fontSize: 14, color: C.ink2 },
  tWide: { width: 58, textAlign: "center", fontSize: 13, color: C.ink2 },
  fix: { backgroundColor: C.white, borderRadius: R.lg, padding: 16, marginBottom: 10, ...shadow },
  fixTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  fixDate: { fontSize: 12, color: C.muted, fontWeight: "600" },
  fixTeam: { flexDirection: "row", alignItems: "center", paddingVertical: 3 },
  fixName: { flex: 1, fontSize: 16, fontWeight: "700", color: C.ink },
  fixScore: { fontSize: 15, fontWeight: "800", color: C.ink },
  fixHint: { fontSize: 11, color: C.faint, marginTop: 6 },
  fixResult: { marginTop: 8, color: C.purple, fontWeight: "700", fontSize: 13 },
  scoreBtn: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", backgroundColor: C.purple, borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 7, marginTop: 10 },
  scoreText: { color: C.white, fontWeight: "800", fontSize: 13 },
  sRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9 },
  sRank: { width: 18, fontSize: 14, fontWeight: "800", color: C.muted },
  sName: { fontSize: 15, fontWeight: "700", color: C.ink },
  sTeam: { fontSize: 12, color: C.muted, marginTop: 1 },
  sValue: { fontSize: 18, fontWeight: "900", color: C.ink },
});
