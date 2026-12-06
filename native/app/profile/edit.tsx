import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Camera } from "lucide-react-native";
import { action, api } from "../../src/api";
import { pickPhoto } from "../../src/photos";
import type { PlayerData } from "../../src/ui/PlayerView";
import { Button, Chip, ErrorText, Field, Grid, Header } from "../../src/ui/kit";
import { Avatar } from "../../src/ui/bits";
import { C, R, shadow } from "../../src/theme";

const ROLES = [
  { v: "BATTER", l: "Batter" },
  { v: "BOWLER", l: "Bowler" },
  { v: "ALL_ROUNDER", l: "All-rounder" },
  { v: "WICKET_KEEPER", l: "Keeper" },
];

export default function EditProfile() {
  const insets = useSafeAreaInsets();
  const [p, setP] = useState<PlayerData | null>(null);
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [role, setRole] = useState("ALL_ROUNDER");
  const [bat, setBat] = useState("RIGHT_HAND");
  const [bowl, setBowl] = useState("NONE");
  const [check, setCheck] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    void api<PlayerData>("/api/native/player/me").then((d) => {
      setP(d);
      setUsername(d.playerCode && !/^P-/.test(d.playerCode) ? d.playerCode : "");
      setName(d.name ?? "");
      setCity(d.city ?? "");
      setPhoto(d.photo);
      setRole(d.playingRole ?? "ALL_ROUNDER");
      setBat(d.battingStyle ?? "RIGHT_HAND");
      setBowl(d.bowlingStyle ?? "NONE");
    });
  }, []);

  useEffect(() => {
    if (!username || username === p?.playerCode) return setCheck(null);
    const t = setTimeout(() => {
      void action<{ ok: boolean; message: string }>("player.checkUsername", username).then((r) => setCheck(r.result.message)).catch(() => undefined);
    }, 500);
    return () => clearTimeout(t);
  }, [username, p?.playerCode]);

  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await action<{ error?: string; ok?: string }>("player.saveProfile", JSON.stringify({ username, name, city, photo, playingRole: role, battingStyle: bat, bowlingStyle: bowl }));
      if (r.result?.error) setErr(r.result.error);
      else router.back();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't save.");
    }
    setBusy(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Edit profile" back />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        <View style={st.card}>
          <Pressable onPress={async () => setPhoto((await pickPhoto()) ?? photo)} style={st.photoRow}>
            <Avatar uri={photo} name={name} size={80} />
            <View style={st.photoBtn}>
              <Camera color={C.purple} size={16} />
              <Text style={st.photoText}>{photo ? "Change photo" : "Add photo"}</Text>
            </View>
          </Pressable>
          <Field label="Username (your Player ID)" value={username} onChangeText={(t) => setUsername(t.toLowerCase().replace(/[^a-z0-9_]/g, ""))} placeholder="e.g. ali_khan" autoCapitalize="none" maxLength={20} />
          {check ? <Text style={st.check}>{check}</Text> : null}
          <Field label="Full name" value={name} onChangeText={setName} maxLength={60} />
          <Field label="City" value={city} onChangeText={setCity} maxLength={60} />
          <Text style={st.label}>Role</Text>
          <Grid>
            {ROLES.map((r) => (
              <Chip key={r.v} label={r.l} active={role === r.v} onPress={() => setRole(r.v)} />
            ))}
          </Grid>
          <Text style={[st.label, { marginTop: 14 }]}>Batting</Text>
          <Grid>
            <Chip label="Right hand" active={bat === "RIGHT_HAND"} onPress={() => setBat("RIGHT_HAND")} />
            <Chip label="Left hand" active={bat === "LEFT_HAND"} onPress={() => setBat("LEFT_HAND")} />
          </Grid>
          <Text style={[st.label, { marginTop: 14 }]}>Bowling</Text>
          <Grid>
            {["NONE", "FAST", "MEDIUM", "LEG_SPIN", "OFF_SPIN"].map((b) => (
              <Chip key={b} label={b === "NONE" ? "Doesn't bowl" : b.replace("_", " ").toLowerCase()} active={bowl === b} onPress={() => setBowl(b)} />
            ))}
          </Grid>
        </View>
        <ErrorText>{err}</ErrorText>
      </ScrollView>
      <View style={[st.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Button title="Save profile" loading={busy} disabled={name.trim().length < 2} onPress={() => void save()} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: C.white, borderRadius: R.lg, padding: 16, ...shadow },
  photoRow: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 16 },
  photoBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.purpleSoft, borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 8 },
  photoText: { color: C.purple, fontWeight: "700", fontSize: 13 },
  label: { fontSize: 13, fontWeight: "700", color: C.ink2, marginBottom: 6 },
  check: { fontSize: 12, color: C.purple, marginTop: -6, marginBottom: 10, fontWeight: "600" },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.border },
});
