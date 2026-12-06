import { useEffect, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { action, form } from "../../src/api";
import { useApi } from "../../src/useApi";
import { Button, Caps, Chip, ErrorText, Field, Grid, Header, Stepper } from "../../src/ui/kit";
import { C, R, shadow } from "../../src/theme";

interface T {
  teams: { id: string; name: string; status: string }[];
  matches: { id: string; name: string; scheduledAt: string | null; venue: string | null; overs: number; status: string; home: { id: string } | null; away: { id: string } | null; live: unknown }[];
}

/** Organiser: change a fixture's date, ground, overs and teams, or reset a scored match. */
export default function EditFixture() {
  const { id, t } = useLocalSearchParams<{ id: string; t: string }>();
  const { data } = useApi<T>(`/api/native/tournament/${t}`);
  const m = data?.matches.find((x) => x.id === id);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [venue, setVenue] = useState("");
  const [overs, setOvers] = useState(8);
  const [home, setHome] = useState<string | null>(null);
  const [away, setAway] = useState<string | null>(null);
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  useEffect(() => {
    if (!m) return;
    if (m.scheduledAt) {
      const d = new Date(new Date(m.scheduledAt).getTime() + 5 * 3600_000).toISOString();
      setDate(d.slice(0, 10));
      setTime(d.slice(11, 16));
    }
    setVenue(m.venue ?? "");
    setOvers(m.overs);
    setHome(m.home?.id ?? null);
    setAway(m.away?.id ?? null);
  }, [m]);

  if (!data || !m) return <View style={{ flex: 1, backgroundColor: C.bg }}><Header title="Edit match" back /></View>;
  const started = !!m.live || m.status === "COMPLETED";
  const teams = data.teams.filter((x) => x.status === "APPROVED");

  const run = async (key: string, name: string, f: Record<string, unknown>) => {
    setBusy(key);
    setErr(null);
    setOk(null);
    try {
      const r = await action<{ error?: string; ok?: string }>(name, id, null, form(f));
      if (r.result?.error) setErr(r.result.error);
      else setOk(r.result?.ok ?? "Saved.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed");
    }
    setBusy(null);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title={`Edit ${m.name}`} back />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {ok && <Text style={st.ok}>{ok}</Text>}
        <ErrorText>{err}</ErrorText>
        <View style={st.card}>
          <Field label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} placeholder="2027-01-15" />
          <Field label="Time (HH:MM, 24h)" value={time} onChangeText={setTime} placeholder="16:30" />
          <Field label="Ground" value={venue} onChangeText={setVenue} />
          {!started && <Stepper label="Overs" value={overs} onChange={setOvers} min={1} max={50} />}
        </View>
        {!started && (
          <>
            <Caps style={st.block}>Home team</Caps>
            <Grid>
              {teams.map((x) => (
                <Chip key={x.id} label={x.name} active={home === x.id} disabled={away === x.id} onPress={() => setHome(x.id)} />
              ))}
            </Grid>
            <Caps style={st.block}>Away team</Caps>
            <Grid>
              {teams.map((x) => (
                <Chip key={x.id} label={x.name} active={away === x.id} disabled={home === x.id} onPress={() => setAway(x.id)} />
              ))}
            </Grid>
          </>
        )}
        <Button title="Save match" loading={busy === "save"} onPress={() => void run("save", "matchAdmin.updateFixture", { scheduledAt: date ? `${date}T${time || "00:00"}` : "", venue, oversPerInnings: overs, homeTeamId: home ?? "", awayTeamId: away ?? "" })} style={{ marginTop: 16 }} />

        {started && (
          <>
            <Caps style={st.block}>Reset this match</Caps>
            <View style={st.card}>
              <Text style={st.hint}>Removes the score, takes the result out of the points table and player stats. The scoring phone is locked out.</Text>
              <Field placeholder='Type "RESET"' value={confirm} onChangeText={setConfirm} autoCapitalize="characters" />
              <Button
                title="Reset match"
                kind="danger"
                loading={busy === "reset"}
                disabled={confirm.trim().toUpperCase() !== "RESET"}
                onPress={() => Alert.alert("Reset this match?", "This can't be undone.", [{ text: "Cancel", style: "cancel" }, { text: "Reset", style: "destructive", onPress: () => void run("reset", "matchAdmin.resetFixture", { confirm }).then(() => router.back()) }])}
              />
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: C.white, borderRadius: R.lg, padding: 16, ...shadow },
  block: { marginTop: 18, marginBottom: 10, marginLeft: 4 },
  hint: { fontSize: 13, color: C.muted, marginBottom: 10, lineHeight: 19 },
  ok: { backgroundColor: C.purpleSoft, color: C.purpleDeep, fontWeight: "700", padding: 10, borderRadius: R.sm },
});
