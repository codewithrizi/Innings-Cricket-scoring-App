import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Camera, Plus, Trash2, UserPlus } from "lucide-react-native";
import { action, api } from "../../src/api";
import { pickPhoto } from "../../src/photos";
import type { SquadData } from "./[id]";
import { Button, Caps, Chip, ErrorText, Field, Grid, Header, Sheet } from "../../src/ui/kit";
import { Avatar, TeamBadge } from "../../src/ui/bits";
import { C, R, shadow } from "../../src/theme";

type Role = "BATTER" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER";
interface P {
  id?: string;
  userId?: string | null;
  name: string;
  photo: string | null;
  speciality: Role;
  battingStyle: "RIGHT_HAND" | "LEFT_HAND";
  bowlingStyle: "NONE" | "FAST" | "MEDIUM" | "LEG_SPIN" | "OFF_SPIN";
  code?: string | null;
}
const COLORS = ["#7B3FE4", "#0B6B36", "#1A6FE0", "#D7263D", "#F59E0B", "#0B0B12", "#0EA5E9", "#DB2777"];
const ROLES: { v: Role; l: string }[] = [
  { v: "BATTER", l: "Batter" },
  { v: "BOWLER", l: "Bowler" },
  { v: "ALL_ROUNDER", l: "All-rounder" },
  { v: "WICKET_KEEPER", l: "Keeper" },
];

/** Create or edit a permanent team (captain only). Same save as the website. */
export default function EditSquad() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState("");
  const [short, setShort] = useState("");
  const [city, setCity] = useState("");
  const [color, setColor] = useState(COLORS[0]);
  const [logo, setLogo] = useState<string | null>(null);
  const [players, setPlayers] = useState<P[]>([]);
  const [newName, setNewName] = useState("");
  const [edit, setEdit] = useState<number | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    void api<SquadData>(`/api/native/squad/${id}`).then((d) => {
      setName(d.name);
      setShort(d.shortName);
      setCity(d.city ?? "");
      setColor(d.color);
      setLogo(d.logoUrl);
      setPlayers(d.players.map((p) => ({ id: p.id, userId: p.userId, name: p.name, photo: p.photo, speciality: p.speciality as Role, battingStyle: p.battingStyle as P["battingStyle"], bowlingStyle: p.bowlingStyle as P["bowlingStyle"], code: p.playerCode })));
    });
  }, [id]);

  const add = () => {
    const n = newName.trim();
    if (!n) return;
    setPlayers((ps) => [...ps, { name: n, photo: null, speciality: "ALL_ROUNDER", battingStyle: "RIGHT_HAND", bowlingStyle: "NONE" }]);
    setNewName("");
  };

  const link = async () => {
    setErr(null);
    try {
      const r = await action<{ error?: string; player?: { userId: string; code: string; name: string; photo: string | null; speciality: Role; battingStyle: P["battingStyle"]; bowlingStyle: P["bowlingStyle"] } }>("player.lookupPlayer", code.trim());
      if (r.result.error || !r.result.player) return setErr(r.result.error ?? "Player not found.");
      const p = r.result.player;
      if (players.some((x) => x.userId === p.userId)) return setErr(`${p.name} is already in the team.`);
      setPlayers((ps) => [...ps, { userId: p.userId, name: p.name, photo: p.photo, speciality: p.speciality, battingStyle: p.battingStyle, bowlingStyle: p.bowlingStyle, code: p.code }]);
      setCode("");
      setLinkOpen(false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't find that player.");
    }
  };

  const save = async () => {
    setErr(null);
    setBusy(true);
    try {
      const payload = JSON.stringify({
        name: name.trim(),
        shortName: (short.trim() || name.trim().slice(0, 3)).toUpperCase().slice(0, 4),
        city: city.trim(),
        color,
        logo,
        players: players.map((p) => ({ id: p.id, userId: p.userId ?? null, name: p.name, photo: p.photo, speciality: p.speciality, battingStyle: p.battingStyle, bowlingStyle: p.bowlingStyle })),
      });
      const r = await action<{ error?: string; ok?: string; id?: string }>("player.saveSquad", id ?? null, payload);
      if (r.result?.error) setErr(r.result.error);
      else router.replace(`/squad/${r.result?.id ?? id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't save.");
    }
    setBusy(false);
  };

  const cur = edit !== null ? players[edit] : null;
  const setCur = (patch: Partial<P>) => setPlayers((ps) => ps.map((p, i) => (i === edit ? { ...p, ...patch } : p)));

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title={id ? "Edit team" : "New team"} back />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        <View style={st.card}>
          <Pressable onPress={async () => setLogo((await pickPhoto()) ?? logo)} style={st.logoRow}>
            <TeamBadge name={name || "T"} short={short} logo={logo} color={color} size={64} />
            <View style={st.logoBtn}>
              <Camera color={C.purple} size={16} />
              <Text style={st.logoText}>{logo ? "Change logo" : "Add logo"}</Text>
            </View>
          </Pressable>
          <Field label="Team name" value={name} onChangeText={setName} placeholder="e.g. Karachi Kings" maxLength={60} />
          <Field label="Short name (2–4 letters)" value={short} onChangeText={(t) => setShort(t.toUpperCase())} placeholder="KK" maxLength={4} autoCapitalize="characters" />
          <Field label="City" value={city} onChangeText={setCity} placeholder="Karachi" maxLength={60} />
          <Text style={st.label}>Colour</Text>
          <View style={st.colors}>
            {COLORS.map((c) => (
              <Pressable key={c} onPress={() => setColor(c)} style={[st.color, { backgroundColor: c }, color === c && st.colorOn]} />
            ))}
          </View>
        </View>

        <Caps style={st.block}>Players ({players.length})</Caps>
        <View style={st.card}>
          <View style={st.addRow}>
            <TextInput value={newName} onChangeText={setNewName} placeholder="Player name" placeholderTextColor={C.faint} style={st.addInput} onSubmitEditing={add} blurOnSubmit={false} maxLength={60} />
            <Pressable onPress={add} style={st.addBtn}>
              <Plus color={C.white} size={20} />
            </Pressable>
          </View>
          <Button title="Add by Player ID" kind="light" small icon={<UserPlus color={C.ink} size={16} />} onPress={() => setLinkOpen(true)} style={{ marginTop: 10 }} />
          {players.map((p, i) => (
            <Pressable key={`${p.id ?? "n"}-${i}`} onPress={() => setEdit(i)} style={st.player}>
              <Avatar uri={p.photo} name={p.name} size={38} />
              <View style={{ flex: 1 }}>
                <Text style={st.pName}>{p.name}</Text>
                <Text style={st.pSub}>
                  {ROLES.find((r) => r.v === p.speciality)?.l}
                  {p.userId ? ` · linked${p.code ? ` @${p.code}` : ""}` : ""}
                </Text>
              </View>
              <Pressable hitSlop={10} onPress={() => Alert.alert(`Remove ${p.name}?`, undefined, [{ text: "Cancel", style: "cancel" }, { text: "Remove", style: "destructive", onPress: () => setPlayers((ps) => ps.filter((_, j) => j !== i)) }])}>
                <Trash2 color={C.muted} size={18} />
              </Pressable>
            </Pressable>
          ))}
        </View>
        <ErrorText>{err}</ErrorText>
      </ScrollView>

      <View style={[st.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Button title={id ? "Save team" : "Create team"} loading={busy} disabled={name.trim().length < 2} onPress={() => void save()} />
      </View>

      <Sheet open={linkOpen} title="Add by Player ID" subtitle="Their runs and wickets go to their own profile." onClose={() => setLinkOpen(false)}>
        <Field placeholder="@username or Player ID" value={code} onChangeText={setCode} autoCapitalize="none" />
        <Button title="Find and add" disabled={code.trim().length < 3} onPress={() => void link()} />
        <ErrorText>{err}</ErrorText>
      </Sheet>

      <Sheet open={!!cur} title={cur?.name ?? ""} onClose={() => setEdit(null)}>
        {cur && (
          <>
            {!cur.userId && (
              <>
                <Field label="Name" value={cur.name} onChangeText={(t) => setCur({ name: t })} maxLength={60} />
                <Button title={cur.photo ? "Change photo" : "Add photo"} kind="light" icon={<Camera color={C.ink} size={16} />} onPress={async () => setCur({ photo: (await pickPhoto()) ?? cur.photo })} style={{ marginBottom: 14 }} />
              </>
            )}
            <Text style={st.label}>Role</Text>
            <Grid>
              {ROLES.map((r) => (
                <Chip key={r.v} label={r.l} active={cur.speciality === r.v} onPress={() => setCur({ speciality: r.v })} />
              ))}
            </Grid>
            <Text style={[st.label, { marginTop: 14 }]}>Batting</Text>
            <Grid>
              <Chip label="Right hand" active={cur.battingStyle === "RIGHT_HAND"} onPress={() => setCur({ battingStyle: "RIGHT_HAND" })} />
              <Chip label="Left hand" active={cur.battingStyle === "LEFT_HAND"} onPress={() => setCur({ battingStyle: "LEFT_HAND" })} />
            </Grid>
            <Text style={[st.label, { marginTop: 14 }]}>Bowling</Text>
            <Grid>
              {(["NONE", "FAST", "MEDIUM", "LEG_SPIN", "OFF_SPIN"] as const).map((b) => (
                <Chip key={b} label={b === "NONE" ? "Doesn't bowl" : b.replace("_", " ").toLowerCase()} active={cur.bowlingStyle === b} onPress={() => setCur({ bowlingStyle: b })} />
              ))}
            </Grid>
            <Button title="Done" onPress={() => setEdit(null)} style={{ marginTop: 18 }} />
          </>
        )}
      </Sheet>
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
  block: { marginTop: 22, marginBottom: 10, marginLeft: 4 },
  addRow: { flexDirection: "row", gap: 8 },
  addInput: { flex: 1, backgroundColor: C.white, borderWidth: 1.5, borderColor: C.border, borderRadius: R.md, paddingHorizontal: 14, paddingVertical: 11, fontSize: 16, color: C.ink },
  addBtn: { width: 48, borderRadius: R.md, backgroundColor: C.purple, alignItems: "center", justifyContent: "center" },
  player: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.border, marginTop: 8 },
  pName: { fontSize: 15, fontWeight: "700", color: C.ink },
  pSub: { fontSize: 12, color: C.muted, marginTop: 1 },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.border },
});
