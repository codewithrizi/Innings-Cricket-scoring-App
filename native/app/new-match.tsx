import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Plus, X } from "lucide-react-native";
import { newId, newScorerKey, saveMatch } from "../src/matches";
import { DEFAULT_EXTRAS, gullyPuffRules, presetRules, validateSetup, type BallKind, type MatchSetup, type PlayerRef, type TeamSetup } from "../src/shared/scoring-engine";
import { Button, Card, Chip, ErrorText, Field, Grid, Header, Label, SectionTitle, Stepper, tap } from "../src/ui/kit";
import { C, R } from "../src/theme";

type Step = 0 | 1 | 2 | 3;
const STEPS = ["Ball", "Teams", "Rules", "Toss"];
const BALLS: { kind: BallKind; name: string; hint: string; color: string }[] = [
  { kind: "TENNIS", name: "Tennis ball", hint: "Taped or plain", color: "#C9E43A" },
  { kind: "HARD", name: "Hard ball", hint: "Leather", color: "#B3263A" },
  { kind: "TAPE", name: "Tape ball", hint: "Street cricket", color: "#E9A23B" },
  { kind: "PUFF", name: "Puff ball gully", hint: "One batter, 6 is out", color: "#7A5CFA" },
];

interface Side {
  name: string;
  players: string[];
}

const shortFrom = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 3)
    .toUpperCase() || name.trim().slice(0, 3).toUpperCase();

export default function NewMatch() {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<Step>(0);
  const [ball, setBall] = useState<BallKind>("TENNIS");
  const [a, setA] = useState<Side>({ name: "", players: [] });
  const [b, setB] = useState<Side>({ name: "", players: [] });
  const [overs, setOvers] = useState(6);
  const [wideRuns, setWideRuns] = useState(1);
  const [noBallRuns, setNoBallRuns] = useState(1);
  const [freeHit, setFreeHit] = useState(true);
  const [lastManStands, setLastManStands] = useState(false);
  const [tossWinner, setTossWinner] = useState<"A" | "B" | null>(null);
  const [decision, setDecision] = useState<"BAT" | "BOWL" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const gully = ball === "PUFF";

  const next = () => {
    setError(null);
    if (step === 1) {
      if (!a.name.trim() || !b.name.trim()) return setError("Write both team names.");
      if (a.players.length < 2 || b.players.length < 2) return setError("Each team needs at least 2 players.");
    }
    setStep((s) => Math.min(3, s + 1) as Step);
  };

  const start = async () => {
    setError(null);
    if (!tossWinner || !decision) return setError("Pick who won the toss and what they chose.");
    const mk = (key: "A" | "B", side: Side): TeamSetup => ({
      id: `team${key}`,
      name: side.name.trim().slice(0, 40),
      shortName: shortFrom(side.name).slice(0, 4),
      players: side.players.map((n, i): PlayerRef => ({ id: `${key.toLowerCase()}${i + 1}`, name: n.trim().slice(0, 40) })),
    });
    const teamA = mk("A", a);
    const teamB = mk("B", b);
    const perSide = Math.max(2, Math.min(15, Math.max(teamA.players.length, teamB.players.length)));
    const extras = { ...DEFAULT_EXTRAS, wideRuns, noBallRuns, freeHitOnNoBall: freeHit };
    const rules = gully
      ? gullyPuffRules(overs, perSide, { extras: { ...extras, freeHitOnNoBall: false, byesAllowed: false, legByesAllowed: false } })
      : presetRules("CUSTOM", overs, { playersPerSide: perSide, powerplayOvers: 0, lastManStands, extras });
    const setup: MatchSetup = {
      matchId: newId("m"),
      title: `${teamA.shortName} vs ${teamB.shortName} · ${overs} ov${gully ? " · Gully" : ""}`,
      ballType: ball,
      rules,
      teamA,
      teamB,
      toss: { winnerTeamId: tossWinner === "A" ? teamA.id : teamB.id, decision },
    };
    try {
      validateSetup(setup);
    } catch (e) {
      return setError(e instanceof Error ? e.message : String(e));
    }
    const now = Date.now();
    await saveMatch({ setup, events: [], scorerKey: newScorerKey(), createdAt: now, updatedAt: now });
    router.replace(`/score/${setup.matchId}`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.canvas }}>
      <Header title="New match" back>
        <View style={st.steps}>
          {STEPS.map((label, i) => (
            <Pressable key={label} disabled={i > step} onPress={() => setStep(i as Step)} style={{ flex: 1 }}>
              <View style={[st.stepBar, i <= step && { backgroundColor: C.greenGlow }]} />
              <Text style={[st.stepText, i === step && { color: C.white }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </Header>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        {step === 0 && (
          <>
            <SectionTitle>Which ball?</SectionTitle>
            {BALLS.map((x) => (
              <Pressable key={x.kind} onPress={() => (tap(), setBall(x.kind))} style={[st.ball, ball === x.kind && st.ballOn]}>
                <View style={[st.ballDot, { backgroundColor: x.color }]} />
                <View style={{ flex: 1 }}>
                  <Text style={st.ballName}>{x.name}</Text>
                  <Text style={st.ballHint}>{x.hint}</Text>
                </View>
                <View style={[st.radio, ball === x.kind && st.radioOn]} />
              </Pressable>
            ))}
          </>
        )}

        {step === 1 && (
          <>
            <TeamEditor title="Team 1" side={a} onChange={setA} />
            <TeamEditor title="Team 2" side={b} onChange={setB} />
          </>
        )}

        {step === 2 && (
          <Card style={{ marginTop: 10 }}>
            <Stepper label="Overs per innings" value={overs} onChange={setOvers} min={1} max={50} />
            <Label>Quick pick</Label>
            <Grid>
              {[2, 4, 5, 6, 8, 10, 20].map((n) => (
                <Chip key={n} label={`${n}`} active={overs === n} onPress={() => setOvers(n)} />
              ))}
            </Grid>
            <View style={{ height: 16 }} />
            <Stepper label="Runs for a wide" value={wideRuns} onChange={setWideRuns} min={0} max={5} />
            <Stepper label="Runs for a no-ball" value={noBallRuns} onChange={setNoBallRuns} min={0} max={5} />
            {!gully && (
              <>
                <Toggle label="Free hit after a no-ball" value={freeHit} onChange={setFreeHit} />
                <Toggle label="Last man stands (last batter bats alone)" value={lastManStands} onChange={setLastManStands} />
              </>
            )}
            {gully && <Text style={st.note}>Puff ball gully: one batter at a time, hitting a six is out, every player bats until out.</Text>}
          </Card>
        )}

        {step === 3 && (
          <>
            <SectionTitle>Who won the toss?</SectionTitle>
            <Grid>
              <Chip label={a.name || "Team 1"} active={tossWinner === "A"} onPress={() => setTossWinner("A")} />
              <Chip label={b.name || "Team 2"} active={tossWinner === "B"} onPress={() => setTossWinner("B")} />
            </Grid>
            <SectionTitle>They chose to</SectionTitle>
            <Grid>
              <Chip label="Bat first" active={decision === "BAT"} onPress={() => setDecision("BAT")} />
              <Chip label="Bowl first" active={decision === "BOWL"} onPress={() => setDecision("BOWL")} />
            </Grid>
            <Card style={{ marginTop: 18 }}>
              <Text style={st.sumTitle}>
                {a.name} vs {b.name}
              </Text>
              <Text style={st.sumText}>
                {BALLS.find((x) => x.kind === ball)?.name} · {overs} overs · {a.players.length} v {b.players.length} players
              </Text>
            </Card>
          </>
        )}

        <ErrorText>{error}</ErrorText>
      </ScrollView>

      <View style={[st.footer, { paddingBottom: insets.bottom + 12 }]}>
        {step > 0 && <Button title="Back" kind="light" onPress={() => setStep((s) => (s - 1) as Step)} style={{ flex: 1 }} />}
        {step < 3 ? <Button title="Next" onPress={next} style={{ flex: 2 }} /> : <Button title="Start scoring" onPress={() => void start()} style={{ flex: 2 }} />}
      </View>
    </View>
  );
}

function TeamEditor({ title, side, onChange }: { title: string; side: Side; onChange: (s: Side) => void }) {
  const [name, setName] = useState("");
  const add = () => {
    const n = name.trim();
    if (!n) return;
    if (side.players.some((p) => p.toLowerCase() === n.toLowerCase())) return setName("");
    if (side.players.length >= 15) return;
    onChange({ ...side, players: [...side.players, n] });
    setName("");
  };
  return (
    <Card style={{ marginTop: 12 }}>
      <Text style={st.teamTitle}>{title}</Text>
      <Field placeholder="Team name" value={side.name} onChangeText={(t) => onChange({ ...side, name: t })} maxLength={40} />
      <Label>Players ({side.players.length})</Label>
      <View style={st.addRow}>
        <TextInput value={name} onChangeText={setName} placeholder="Player name" placeholderTextColor={C.faint} style={st.addInput} onSubmitEditing={add} returnKeyType="done" blurOnSubmit={false} maxLength={40} />
        <Pressable onPress={add} style={st.addBtn}>
          <Plus color={C.white} size={20} />
        </Pressable>
      </View>
      <View style={st.players}>
        {side.players.map((p, i) => (
          <View key={p} style={st.player}>
            <Text style={st.playerNum}>{i + 1}</Text>
            <Text style={st.playerName} numberOfLines={1}>
              {p}
            </Text>
            <Pressable hitSlop={8} onPress={() => onChange({ ...side, players: side.players.filter((x) => x !== p) })}>
              <X color={C.muted} size={16} />
            </Pressable>
          </View>
        ))}
      </View>
      {side.players.length === 0 && <Text style={st.note}>Add at least 2 players. The first player you add is listed first.</Text>}
    </Card>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable onPress={() => (tap(), onChange(!value))} style={st.toggleRow}>
      <Text style={st.toggleLabel}>{label}</Text>
      <View style={[st.toggle, value && { backgroundColor: C.green }]}>
        <View style={[st.knob, value && { transform: [{ translateX: 20 }] }]} />
      </View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  steps: { flexDirection: "row", gap: 6, marginTop: 16 },
  stepBar: { height: 4, borderRadius: 2, backgroundColor: C.line },
  stepText: { color: "rgba(255,255,255,0.5)", fontSize: 12, fontWeight: "700", marginTop: 6 },
  ball: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: C.white, borderRadius: R.lg, padding: 16, marginBottom: 10, borderWidth: 2, borderColor: "transparent" },
  ballOn: { borderColor: C.green },
  ballDot: { width: 38, height: 38, borderRadius: 19 },
  ballName: { fontSize: 16, fontWeight: "800", color: C.ink },
  ballHint: { fontSize: 13, color: C.muted, marginTop: 2 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: C.border },
  radioOn: { borderColor: C.green, borderWidth: 7 },
  teamTitle: { fontSize: 17, fontWeight: "800", color: C.ink, marginBottom: 10 },
  addRow: { flexDirection: "row", gap: 8 },
  addInput: { flex: 1, backgroundColor: "#F9FAFB", borderWidth: 1.5, borderColor: C.border, borderRadius: R.md, paddingHorizontal: 14, paddingVertical: 11, fontSize: 16, color: C.ink },
  addBtn: { width: 48, borderRadius: R.md, backgroundColor: C.navy, alignItems: "center", justifyContent: "center" },
  players: { marginTop: 10, gap: 6 },
  player: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.canvas, borderRadius: R.sm, paddingVertical: 9, paddingHorizontal: 12 },
  playerNum: { width: 20, fontSize: 13, fontWeight: "800", color: C.muted },
  playerName: { flex: 1, fontSize: 15, fontWeight: "600", color: C.ink },
  note: { fontSize: 13, color: C.muted, marginTop: 8, lineHeight: 19 },
  toggleRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  toggleLabel: { flex: 1, fontSize: 14, fontWeight: "600", color: C.ink2 },
  toggle: { width: 46, height: 26, borderRadius: 13, backgroundColor: C.border, padding: 3 },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: C.white },
  sumTitle: { fontSize: 17, fontWeight: "800", color: C.ink },
  sumText: { fontSize: 14, color: C.muted, marginTop: 4 },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", gap: 10, paddingHorizontal: 16, paddingTop: 12, backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.border },
});
