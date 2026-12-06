import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Camera } from "lucide-react-native";
import { action, api } from "../../src/api";
import { pickPhoto } from "../../src/photos";
import { Button, Chip, ErrorText, Field, Grid, Header } from "../../src/ui/kit";
import { TeamBadge } from "../../src/ui/bits";
import { C, R, shadow } from "../../src/theme";

const COLORS = ["#7B3FE4", "#0B6B36", "#1A6FE0", "#D7263D", "#F59E0B", "#0B0B12", "#0EA5E9", "#DB2777"];
const BALLS = [
  { v: "TENNIS", l: "Tennis" },
  { v: "TAPE", l: "Tape" },
  { v: "LEATHER", l: "Hard / leather" },
  { v: "PUFF", l: "Puff" },
];

export default function EditClub() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [balls, setBalls] = useState<string[]>(["TENNIS"]);
  const [about, setAbout] = useState("");
  const [color, setColor] = useState(COLORS[0]);
  const [logo, setLogo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    void api<{ name: string; city: string; year: number | null; balls: string[]; about: string | null; color: string; logoUrl: string | null }>(`/api/native/club/${id}`).then((c) => {
      setName(c.name);
      setCity(c.city);
      setYear(c.year ? String(c.year) : "");
      setBalls(c.balls.length ? c.balls : ["TENNIS"]);
      setAbout(c.about ?? "");
      setColor(c.color);
      setLogo(c.logoUrl);
    });
  }, [id]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title={id ? "Edit club" : "New club"} back />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        <View style={st.card}>
          <Pressable onPress={async () => setLogo((await pickPhoto()) ?? logo)} style={st.logoRow}>
            <TeamBadge name={name || "C"} logo={logo} color={color} size={64} />
            <View style={st.logoBtn}>
              <Camera color={C.purple} size={16} />
              <Text style={st.logoText}>{logo ? "Change logo" : "Add logo"}</Text>
            </View>
          </Pressable>
          <Field label="Club name" value={name} onChangeText={setName} maxLength={60} />
          <Field label="City" value={city} onChangeText={setCity} maxLength={60} />
          <Field label="Founded in (year)" value={year} onChangeText={setYear} keyboardType="number-pad" maxLength={4} />
          <Text style={st.label}>Ball types you play</Text>
          <Grid>
            {BALLS.map((b) => (
              <Chip key={b.v} label={b.l} active={balls.includes(b.v)} onPress={() => setBalls((x) => (x.includes(b.v) ? x.filter((y) => y !== b.v) : [...x, b.v]))} />
            ))}
          </Grid>
          <View style={{ height: 14 }} />
          <Field label="About (optional)" value={about} onChangeText={setAbout} multiline maxLength={300} style={{ minHeight: 80, textAlignVertical: "top" }} />
          <Text style={st.label}>Colour</Text>
          <View style={st.colors}>
            {COLORS.map((c) => (
              <Pressable key={c} onPress={() => setColor(c)} style={[st.color, { backgroundColor: c }, color === c && st.colorOn]} />
            ))}
          </View>
        </View>
        <ErrorText>{err}</ErrorText>
      </ScrollView>
      <View style={[st.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Button
          title={id ? "Save club" : "Create club"}
          loading={busy}
          disabled={name.trim().length < 2 || city.trim().length < 2}
          onPress={async () => {
            setBusy(true);
            setErr(null);
            try {
              const r = await action<{ error?: string; id?: string }>("team.saveClub", id ?? null, JSON.stringify({ name, city, year, balls, about, color, logo }));
              if (r.result?.error) setErr(r.result.error);
              else router.replace(`/club/${r.result?.id ?? id}`);
            } catch (e) {
              setErr(e instanceof Error ? e.message : "Couldn't save.");
            }
            setBusy(false);
          }}
        />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: C.white, borderRadius: R.lg, padding: 16, ...shadow },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 16 },
  logoBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.purpleSoft, borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 8 },
  logoText: { color: C.purple, fontWeight: "700", fontSize: 13 },
  label: { fontSize: 13, fontWeight: "700", color: C.ink2, marginBottom: 6 },
  colors: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  color: { width: 34, height: 34, borderRadius: 17 },
  colorOn: { borderWidth: 3, borderColor: C.white, shadowColor: "#000", shadowOpacity: 0.3, shadowRadius: 4, elevation: 4 },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.border },
});
