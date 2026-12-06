import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import { Share2 } from "lucide-react-native";
import { api } from "../../src/api";
import { GLYPH, usePosterEngine } from "../../src/PosterEngine";
import { shareImage } from "../../src/share";
import { Button, Caps, Chip, ErrorText, Field, Grid, Header } from "../../src/ui/kit";
import { C, R } from "../../src/theme";

const AWARDS = ["WINNERS", "RUNNERS-UP", "PLAYER OF THE TOURNAMENT", "BEST BATTER", "BEST BOWLER", "PARTICIPATION"];

/** Winner / runner-up / best player certificates (landscape, print-ready). */
export default function Certificate() {
  const { t } = useLocalSearchParams<{ t: string }>();
  const engine = usePosterEngine();
  const [event, setEvent] = useState("");
  const [award, setAward] = useState(AWARDS[0]);
  const [name, setName] = useState("");
  const [line, setLine] = useState("");
  const [date, setDate] = useState(new Date().toLocaleDateString([], { day: "numeric", month: "long", year: "numeric" }));
  const [signName, setSignName] = useState("");
  const [tpl, setTpl] = useState("gold");
  const [out, setOut] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    void api<{ title: string; club: { name: string } | null }>(`/api/native/tournament/${t}`).then((d) => {
      setEvent(d.title);
      setSignName(d.club?.name ?? "");
      setLine(`for winning ${d.title}`);
    });
  }, [t]);

  const data = useMemo(() => ({ heading: "CERTIFICATE OF ACHIEVEMENT", award, name, line, event, date, signName, signRole: "Organiser", logo: null, glyph: GLYPH }), [award, name, line, event, date, signName]);

  useEffect(() => {
    if (!event) return;
    let live = true;
    const h = setTimeout(() => {
      setBusy(true);
      engine
        .render({ kind: "certificate", data, design: tpl, size: "" })
        .then((d) => live && setOut(d))
        .catch((e) => live && setErr(e instanceof Error ? e.message : "Couldn't make the certificate."))
        .finally(() => live && setBusy(false));
    }, 400);
    return () => {
      live = false;
      clearTimeout(h);
    };
  }, [data, tpl, engine, event]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Certificates" subtitle={event} back />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={st.preview}>
          {out ? <Image source={{ uri: out }} style={{ width: "100%", height: "100%" }} contentFit="contain" /> : null}
          {busy && (
            <View style={st.busy}>
              <ActivityIndicator color={C.white} />
            </View>
          )}
        </View>
        <Caps style={st.block}>Design</Caps>
        <Grid>
          {(engine.meta?.certificate ?? [{ id: "gold", label: "Gold" }]).map((d) => (
            <Chip key={d.id} label={d.label} active={tpl === d.id} onPress={() => setTpl(d.id)} />
          ))}
        </Grid>
        <Caps style={st.block}>Award</Caps>
        <Grid>
          {AWARDS.map((a) => (
            <Chip key={a} label={a.toLowerCase()} active={award === a} onPress={() => setAward(a)} />
          ))}
        </Grid>
        <View style={{ height: 14 }} />
        <Field label="Given to (team or player)" value={name} onChangeText={setName} />
        <Field label="Line" value={line} onChangeText={setLine} />
        <Field label="Date" value={date} onChangeText={setDate} />
        <Field label="Signed by" value={signName} onChangeText={setSignName} />
        <ErrorText>{err}</ErrorText>
        <Button title="Share certificate" icon={<Share2 color={C.white} size={18} />} disabled={!out || busy || !name.trim()} onPress={() => out && void shareImage(out, `certificate-${name}`)} style={{ marginTop: 10 }} />
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  preview: { width: "100%", aspectRatio: 1754 / 1240, borderRadius: R.md, overflow: "hidden", backgroundColor: C.black },
  busy: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.25)" },
  block: { marginTop: 18, marginBottom: 10, marginLeft: 4 },
});
