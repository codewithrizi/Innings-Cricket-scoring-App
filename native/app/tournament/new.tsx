import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { action, form } from "../../src/api";
import { useApi } from "../../src/useApi";
import { Button, Caps, Chip, ErrorText, Field, Grid, Header, Stepper } from "../../src/ui/kit";
import { C, R, shadow } from "../../src/theme";

const FORMATS = [
  { v: "SINGLE_ROUND_ROBIN", l: "League", hint: "Everyone plays everyone" },
  { v: "DOUBLE_ROUND_ROBIN", l: "Double league", hint: "Home and away" },
  { v: "KNOCKOUT", l: "Knockout", hint: "Lose and you're out" },
  { v: "GROUP_STAGE_KNOCKOUT", l: "Groups + knockout", hint: "Pools, then playoffs" },
];
const BALLS = [
  { v: "TENNIS", l: "Tennis" },
  { v: "TAPE", l: "Tape" },
  { v: "HARD_TENNIS", l: "Hard tennis" },
  { v: "LEATHER", l: "Leather" },
  { v: "PUFF", l: "Puff" },
];

/** Create a tournament in one of your clubs (same rules as the website). */
export default function NewTournament() {
  const params = useLocalSearchParams<{ club?: string }>();
  const insets = useSafeAreaInsets();
  const { data: clubs } = useApi<{ clubs: { id: string; name: string }[] }>("/api/native/clubs?run=1");
  const [clubId, setClubId] = useState<string | null>(params.club ?? null);
  const [quickName, setQuickName] = useState("");
  const [title, setTitle] = useState("");
  const [city, setCity] = useState("");
  const [venue, setVenue] = useState("");
  const [ball, setBall] = useState("TENNIS");
  const [fmt, setFmt] = useState("SINGLE_ROUND_ROBIN");
  const [overs, setOvers] = useState(8);
  const [players, setPlayers] = useState(11);
  const [groups, setGroups] = useState(2);
  const [advance, setAdvance] = useState(2);
  const [wide, setWide] = useState(1);
  const [nb, setNb] = useState(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!clubId && clubs?.clubs.length) setClubId(clubs.clubs[0].id);
  }, [clubs, clubId]);

  const create = async () => {
    setErr(null);
    setBusy(true);
    try {
      let club = clubId;
      if (!club) {
        const q = await action<{ id?: string; error?: string }>("quick.quickClub", quickName.trim(), city.trim());
        if (q.result?.error || !q.result?.id) {
          setBusy(false);
          return setErr(q.result?.error ?? "Write your club or organiser name.");
        }
        club = q.result.id;
      }
      const r = await action<{ error?: string } | null>(
        "main.createTournament",
        null,
        form({
          clubId: club,
          title,
          city,
          venue,
          ballType: ball,
          format: fmt,
          matchFormat: "CUSTOM",
          oversPerInnings: overs,
          maxOversPerBowler: 0,
          playersPerSide: players,
          powerplayOvers: 0,
          groupCount: fmt === "GROUP_STAGE_KNOCKOUT" ? groups : 1,
          teamsAdvancingPerGroup: advance,
          wideRuns: wide,
          noBallRuns: nb,
          minusRunsPerWicket: 0,
        }),
      );
      if (r.result?.error) setErr(r.result.error);
      else if (r.redirect) {
        const m = r.redirect.match(/\/leagues\/([^/?#]+)/);
        router.replace(m ? `/tournament/${m[1]}` : "/tournaments");
      } else router.replace("/tournaments");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't create.");
    }
    setBusy(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="New tournament" back />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        <Caps style={st.block}>Organised by</Caps>
        {clubs && clubs.clubs.length > 0 ? (
          <Grid>
            {clubs.clubs.map((c) => (
              <Chip key={c.id} label={c.name} active={clubId === c.id} onPress={() => setClubId(c.id)} />
            ))}
          </Grid>
        ) : (
          <View style={st.card}>
            <Text style={st.hint}>Tournaments are created in a club's name. Write your club or organiser name and we'll make it for you.</Text>
            <Field placeholder="Club / organiser name" value={quickName} onChangeText={setQuickName} maxLength={60} />
          </View>
        )}

        <Caps style={st.block}>Details</Caps>
        <View style={st.card}>
          <Field label="Tournament name" value={title} onChangeText={setTitle} maxLength={80} placeholder="e.g. Ramzan Cup 2027" />
          <Field label="City" value={city} onChangeText={setCity} maxLength={60} />
          <Field label="Ground (optional)" value={venue} onChangeText={setVenue} maxLength={80} />
          <Text style={st.label}>Ball</Text>
          <Grid>
            {BALLS.map((b) => (
              <Chip key={b.v} label={b.l} active={ball === b.v} onPress={() => setBall(b.v)} />
            ))}
          </Grid>
        </View>

        <Caps style={st.block}>Format</Caps>
        <Grid>
          {FORMATS.map((f) => (
            <Chip key={f.v} label={f.l} hint={f.hint} active={fmt === f.v} onPress={() => setFmt(f.v)} />
          ))}
        </Grid>

        <Caps style={st.block}>Rules</Caps>
        <View style={st.card}>
          <Stepper label="Overs per innings" value={overs} onChange={setOvers} min={1} max={50} />
          <Stepper label="Players per side" value={players} onChange={setPlayers} min={2} max={15} />
          {fmt === "GROUP_STAGE_KNOCKOUT" && (
            <>
              <Stepper label="Groups" value={groups} onChange={setGroups} min={1} max={8} />
              <Stepper label="Teams going through per group" value={advance} onChange={setAdvance} min={1} max={8} />
            </>
          )}
          <Stepper label="Runs for a wide" value={wide} onChange={setWide} min={0} max={5} />
          <Stepper label="Runs for a no-ball" value={nb} onChange={setNb} min={0} max={5} />
        </View>
        <ErrorText>{err}</ErrorText>
      </ScrollView>
      <View style={[st.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Button title="Create tournament" loading={busy} disabled={title.trim().length < 3 || city.trim().length < 2} onPress={() => void create()} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  block: { marginTop: 18, marginBottom: 10, marginLeft: 4 },
  card: { backgroundColor: C.white, borderRadius: R.lg, padding: 16, ...shadow },
  label: { fontSize: 13, fontWeight: "700", color: C.ink2, marginBottom: 6 },
  hint: { fontSize: 13, color: C.muted, marginBottom: 10, lineHeight: 19 },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.border },
});
