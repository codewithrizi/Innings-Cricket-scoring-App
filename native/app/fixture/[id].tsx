import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check } from "lucide-react-native";
import { useApi } from "../../src/useApi";
import { newId, newScorerKey, saveMatch, takeOver } from "../../src/matches";
import { validateSetup, type BallKind, type MatchRules, type MatchSetup } from "../../src/shared/scoring-engine";
import { Button, Caps, Chip, Empty, ErrorText, Grid, Header, tap } from "../../src/ui/kit";
import { C, R, shadow } from "../../src/theme";

interface FTeam {
  id: string;
  name: string;
  shortName: string;
  logoUrl?: string;
  color?: string;
  players: { id: string; name: string; isWicketKeeper: boolean; isCaptain: boolean; userId?: string }[];
}
interface Fx {
  fixtureId: string;
  tournamentId: string;
  liveId: string | null;
  title: string;
  subtitle: string;
  ball: BallKind;
  rules: MatchRules;
  home: FTeam;
  away: FTeam;
}

/** Start scoring a tournament fixture: pick each side's playing players, the toss, go. */
export default function FixtureStart() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { data, error } = useApi<Fx>(`/api/native/fixture/${id}`);
  const [playing, setPlaying] = useState<Record<string, Set<string>>>({});
  const [toss, setToss] = useState<string | null>(null);
  const [decision, setDecision] = useState<"BAT" | "BOWL" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const limit = data ? (data.rules.singleBatter ? 99 : data.rules.playersPerSide) : 11;
  useEffect(() => {
    if (!data) return;
    setPlaying({
      [data.home.id]: new Set(data.home.players.slice(0, limit).map((p) => p.id)),
      [data.away.id]: new Set(data.away.players.slice(0, limit).map((p) => p.id)),
    });
  }, [data, limit]);

  const teams = useMemo(() => (data ? [data.home, data.away] : []), [data]);

  if (!data)
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Header title="Start match" back />
        {error ? <Empty title={error} /> : null}
      </View>
    );

  if (data.liveId)
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Header title="Start match" back />
        <Empty
          title="This match is already being scored"
          text="Another phone is scoring it. You can take over scoring on this phone."
          action={
            <Button
              title="Take over scoring"
              loading={busy}
              onPress={async () => {
                setBusy(true);
                const r = await takeOver(data.liveId!);
                setBusy(false);
                if (r.ok) router.replace(`/score/${data.liveId}`);
                else setErr(r.error);
              }}
              style={{ marginTop: 14, alignSelf: "stretch" }}
            />
          }
        />
        <View style={{ paddingHorizontal: 16 }}>
          <ErrorText>{err}</ErrorText>
        </View>
      </View>
    );

  const toggle = (teamId: string, pid: string) => {
    tap();
    setPlaying((cur) => {
      const s = new Set(cur[teamId]);
      if (s.has(pid)) s.delete(pid);
      else if (s.size < limit) s.add(pid);
      return { ...cur, [teamId]: s };
    });
  };

  const start = async () => {
    setErr(null);
    if (!toss || !decision) return setErr("Pick who won the toss and what they chose.");
    const mk = (t: FTeam) => ({
      id: t.id,
      name: t.name,
      shortName: t.shortName,
      ...(t.logoUrl ? { logoUrl: t.logoUrl } : {}),
      ...(t.color ? { color: t.color } : {}),
      players: t.players.filter((p) => playing[t.id]?.has(p.id)).map((p) => ({ id: p.id, name: p.name, userId: p.userId, isCaptain: p.isCaptain, isWicketKeeper: p.isWicketKeeper })),
    });
    const setup: MatchSetup = { matchId: newId("m"), title: data.title, ballType: data.ball, rules: data.rules, teamA: mk(data.home), teamB: mk(data.away), toss: { winnerTeamId: toss, decision } };
    try {
      validateSetup(setup);
    } catch (e) {
      return setErr(e instanceof Error ? e.message : String(e));
    }
    setBusy(true);
    const now = Date.now();
    await saveMatch({ setup, events: [], scorerKey: newScorerKey(), fixtureId: data.fixtureId, tournamentId: data.tournamentId, createdAt: now, updatedAt: now });
    setBusy(false);
    router.replace(`/score/${setup.matchId}`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title={`${data.home.shortName} vs ${data.away.shortName}`} subtitle={data.subtitle} back />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
        <Text style={st.note}>
          {data.rules.oversPerInnings} overs{data.rules.singleBatter ? " · gully rules" : ` · ${data.rules.playersPerSide}-a-side`}. Tap players to choose who plays.
        </Text>
        {teams.map((t) => (
          <View key={t.id} style={st.card}>
            <View style={st.cardHead}>
              <Text style={st.team}>{t.name}</Text>
              <Text style={st.count}>
                {playing[t.id]?.size ?? 0}
                {data.rules.singleBatter ? "" : `/${limit}`}
              </Text>
            </View>
            {t.players.map((p) => {
              const on = playing[t.id]?.has(p.id);
              return (
                <Pressable key={p.id} onPress={() => toggle(t.id, p.id)} style={st.player}>
                  <View style={[st.check, on && st.checkOn]}>{on && <Check color={C.white} size={14} />}</View>
                  <Text style={[st.pName, !on && { color: C.muted }]}>{p.name}</Text>
                  {p.isCaptain && <Text style={st.tag}>C</Text>}
                  {p.isWicketKeeper && <Text style={st.tag}>WK</Text>}
                </Pressable>
              );
            })}
            {t.players.length === 0 && <Text style={st.note}>This team has no players yet. The captain needs to add the squad.</Text>}
          </View>
        ))}
        <Caps style={st.block}>Who won the toss?</Caps>
        <Grid>
          {teams.map((t) => (
            <Chip key={t.id} label={t.name} active={toss === t.id} onPress={() => setToss(t.id)} />
          ))}
        </Grid>
        <Caps style={st.block}>They chose to</Caps>
        <Grid>
          <Chip label="Bat first" active={decision === "BAT"} onPress={() => setDecision("BAT")} />
          <Chip label="Bowl first" active={decision === "BOWL"} onPress={() => setDecision("BOWL")} />
        </Grid>
        <ErrorText>{err}</ErrorText>
      </ScrollView>
      <View style={[st.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Button title="Start scoring" loading={busy} onPress={() => void start()} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  note: { fontSize: 13, color: C.muted, marginBottom: 10, lineHeight: 19 },
  card: { backgroundColor: C.white, borderRadius: R.lg, padding: 14, marginBottom: 12, ...shadow },
  cardHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  team: { fontSize: 17, fontWeight: "800", color: C.ink },
  count: { fontSize: 14, fontWeight: "800", color: C.purple },
  player: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 9 },
  check: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: C.border, alignItems: "center", justifyContent: "center" },
  checkOn: { backgroundColor: C.purple, borderColor: C.purple },
  pName: { flex: 1, fontSize: 15, fontWeight: "600", color: C.ink },
  tag: { fontSize: 11, fontWeight: "800", color: C.purple, backgroundColor: C.purpleSoft, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, overflow: "hidden" },
  block: { marginTop: 18, marginBottom: 10, marginLeft: 4 },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.border },
});
