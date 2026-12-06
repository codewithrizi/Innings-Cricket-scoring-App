import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { action, form } from "../../../src/api";
import { useApi } from "../../../src/useApi";
import { Button, Caps, Chip, ErrorText, Field, Grid, Header, tap } from "../../../src/ui/kit";
import { C, R, shadow } from "../../../src/theme";

const METHODS = ["JazzCash", "Easypaisa", "Bank account", "SadaPay", "NayaPay", "Raast", "Cash", "Other"];

interface T {
  title: string;
  status: string;
  format: string;
  teams: { id: string; status: string }[];
  matches: { id: string; stage: string; status: string }[];
  registration: { state: { open: boolean } | null; entryFee: number | null; deadline: string | null; methods: { method: string; title: string; account: string; bank?: string }[]; paymentLink: string | null; prizeInfo: string | null; note: string | null; contactPhone: string | null };
}

/** Organiser tools: add teams, registration & entry fee, fixtures and playoffs, publish. */
export default function Manage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: t, reload } = useApi<T>(`/api/native/tournament/${id}`);
  const [code, setCode] = useState("");
  const [teamName, setTeamName] = useState("");
  const [open, setOpen] = useState(false);
  const [fee, setFee] = useState("");
  const [deadline, setDeadline] = useState("");
  const [methods, setMethods] = useState<{ method: string; title: string; account: string; bank?: string }[]>([]);
  const [link, setLink] = useState("");
  const [prize, setPrize] = useState("");
  const [note, setNote] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!t) return;
    const r = t.registration;
    setOpen(!!r.state?.open || false);
    setFee(r.entryFee ? String(r.entryFee) : "");
    setDeadline(r.deadline ? r.deadline.slice(0, 10) : "");
    setMethods(r.methods ?? []);
    setLink(r.paymentLink ?? "");
    setPrize(r.prizeInfo ?? "");
    setNote(r.note ?? "");
    setPhone(r.contactPhone ?? "");
  }, [t]);

  const run = async (key: string, name: string, ...args: unknown[]) => {
    setBusy(key);
    setErr(null);
    setMsg(null);
    try {
      const r = await action<{ error?: string; ok?: string } | null>(name, ...args);
      if (r.result?.error) setErr(r.result.error);
      else setMsg(r.result?.ok ?? "Done.");
      await reload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong");
    }
    setBusy(null);
  };

  if (!t) return <View style={{ flex: 1, backgroundColor: C.bg }}><Header title="Manage" back /></View>;
  const approved = t.teams.filter((x) => x.status === "APPROVED").length;
  const groupDone = t.matches.some((m) => m.stage === "GROUP" || m.stage === "LEAGUE") && t.matches.filter((m) => m.stage === "GROUP" || m.stage === "LEAGUE").every((m) => m.status === "COMPLETED");

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Manage" subtitle={t.title} back />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {msg && <Text style={st.ok}>{msg}</Text>}
        <ErrorText>{err}</ErrorText>

        <Caps style={st.block}>Add teams</Caps>
        <View style={st.card}>
          <Field label="By Team ID (brings the whole squad)" value={code} onChangeText={(v) => setCode(v.toUpperCase())} placeholder="T-ABC123" autoCapitalize="characters" />
          <Button title="Add team" small loading={busy === "code"} disabled={code.trim().length < 4} onPress={() => void run("code", "player.enrollTeamByCode", id, null, form({ code })).then(() => setCode(""))} />
          <View style={st.sep} />
          <Field label="Or just a name (captain fills the squad later)" value={teamName} onChangeText={setTeamName} placeholder="Team name" />
          <Button title="Add by name" small kind="light" loading={busy === "name"} disabled={teamName.trim().length < 2} onPress={() => void run("name", "main.addTeam", id, null, form({ name: teamName })).then(() => setTeamName(""))} />
        </View>

        <Caps style={st.block}>Online registration</Caps>
        <View style={st.card}>
          <Pressable onPress={() => (tap(), setOpen(!open))} style={st.toggleRow}>
            <Text style={st.toggleLabel}>Teams can register themselves</Text>
            <View style={[st.toggle, open && { backgroundColor: C.purple }]}>
              <View style={[st.knob, open && { transform: [{ translateX: 20 }] }]} />
            </View>
          </Pressable>
          {open && (
            <>
              <Field label="Entry fee (Rs, empty = free)" value={fee} onChangeText={setFee} keyboardType="number-pad" />
              <Field label="Last date (YYYY-MM-DD, optional)" value={deadline} onChangeText={setDeadline} placeholder="2027-01-31" />
              {!!fee && (
                <>
                  <Text style={st.label}>How teams pay</Text>
                  {methods.map((m, i) => (
                    <View key={i} style={st.method}>
                      <Grid>
                        {METHODS.map((x) => (
                          <Chip key={x} label={x} active={m.method === x} onPress={() => setMethods((ms) => ms.map((y, j) => (j === i ? { ...y, method: x } : y)))} />
                        ))}
                      </Grid>
                      <View style={{ height: 10 }} />
                      <Field placeholder="Account title" value={m.title} onChangeText={(v) => setMethods((ms) => ms.map((y, j) => (j === i ? { ...y, title: v } : y)))} />
                      <Field placeholder="Account / phone number" value={m.account} onChangeText={(v) => setMethods((ms) => ms.map((y, j) => (j === i ? { ...y, account: v } : y)))} />
                      {m.method === "Bank account" && <Field placeholder="Bank name" value={m.bank ?? ""} onChangeText={(v) => setMethods((ms) => ms.map((y, j) => (j === i ? { ...y, bank: v } : y)))} />}
                      <Button title="Remove" kind="ghost" small onPress={() => setMethods((ms) => ms.filter((_, j) => j !== i))} />
                    </View>
                  ))}
                  {methods.length < 4 && <Button title="Add a payment method" kind="light" small onPress={() => setMethods((ms) => [...ms, { method: "JazzCash", title: "", account: "" }])} style={{ marginBottom: 10 }} />}
                  <Field label="Payment link (optional)" value={link} onChangeText={setLink} placeholder="https://" autoCapitalize="none" />
                </>
              )}
              <Field label="Prizes (optional)" value={prize} onChangeText={setPrize} maxLength={400} />
              <Field label="Note for teams (optional)" value={note} onChangeText={setNote} maxLength={800} multiline />
              <Field label="Contact phone (optional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
            </>
          )}
          <Button
            title="Save registration"
            small
            loading={busy === "reg"}
            onPress={() =>
              void run(
                "reg",
                "registration.saveRegistrationSettings",
                id,
                JSON.stringify({ open, entryFee: fee ? Number(fee) : null, deadline, methods: methods.map((m) => ({ ...m, bank: m.bank ?? "" })), paymentLink: link, prizeInfo: prize, note, contactPhone: phone }),
              )
            }
          />
        </View>

        <Caps style={st.block}>Fixtures</Caps>
        <View style={st.card}>
          <Text style={st.hint}>
            {approved} approved teams · {t.matches.length} matches
          </Text>
          {t.matches.length === 0 && (
            <Button title="Generate fixtures" small loading={busy === "gen"} disabled={approved < 2} onPress={() => Alert.alert("Generate fixtures?", undefined, [{ text: "Cancel", style: "cancel" }, { text: "Generate", onPress: () => void run("gen", "main.generateFixtures", id) }])} />
          )}
          {t.format === "GROUP_STAGE_KNOCKOUT" && t.matches.length === 0 && <Button title="Put teams into groups automatically" small kind="light" loading={busy === "pools"} onPress={() => void run("pools", "main.autoAssignPools", id)} style={{ marginTop: 8 }} />}
          {groupDone && t.format !== "SINGLE_ROUND_ROBIN" && t.format !== "DOUBLE_ROUND_ROBIN" && <Button title="Fill the playoffs" small loading={busy === "po"} onPress={() => void run("po", "main.fillPlayoffs", id)} style={{ marginTop: 8 }} />}
        </View>

        {t.status === "DRAFT" && (
          <>
            <Caps style={st.block}>Publish</Caps>
            <Button title="Publish tournament" loading={busy === "pub"} onPress={() => void run("pub", "main.publishTournament", id)} />
          </>
        )}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  block: { marginTop: 20, marginBottom: 10, marginLeft: 4 },
  card: { backgroundColor: C.white, borderRadius: R.lg, padding: 16, ...shadow },
  sep: { height: 1, backgroundColor: C.border, marginVertical: 16 },
  label: { fontSize: 13, fontWeight: "700", color: C.ink2, marginBottom: 6 },
  hint: { fontSize: 13, color: C.muted, marginBottom: 10 },
  ok: { backgroundColor: C.purpleSoft, color: C.purpleDeep, fontWeight: "700", padding: 10, borderRadius: R.sm },
  method: { borderWidth: 1, borderColor: C.border, borderRadius: R.md, padding: 12, marginBottom: 10 },
  toggleRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 6, marginBottom: 10 },
  toggleLabel: { flex: 1, fontSize: 15, fontWeight: "600", color: C.ink },
  toggle: { width: 46, height: 26, borderRadius: 13, backgroundColor: C.border, padding: 3 },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: C.white },
});
