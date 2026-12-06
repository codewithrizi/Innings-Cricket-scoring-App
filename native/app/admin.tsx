import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { action, api } from "../src/api";
import { Button, Caps, ErrorText, Field, Header, tap } from "../src/ui/kit";
import { C, R, shadow } from "../src/theme";

const FEATURES: { key: string; title: string }[] = [
  { key: "ads", title: "Ads" },
  { key: "scorecardShare", title: "Scorecard share" },
  { key: "potm", title: "Player of the Match" },
  { key: "awards", title: "Tournament awards" },
  { key: "registration", title: "Registration with entry fee" },
  { key: "rainRule", title: "Rain rule" },
  { key: "records", title: "Personal records" },
  { key: "certificates", title: "Certificates" },
  { key: "weeklySummary", title: "Weekly summary notification" },
  { key: "badges", title: "Badges" },
  { key: "missions", title: "Missions" },
];

/** Admin tools in the app: feature switches and a notification to everyone. */
export default function Admin() {
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    void api<Record<string, boolean>>("/api/features").then(setFlags).catch(() => undefined);
  }, []);
  const run = async (name: string, ...args: unknown[]) => {
    setErr(null);
    setMsg(null);
    try {
      const r = await action<{ error?: string; ok?: string }>(name, ...args);
      if (r.result?.error) setErr(r.result.error);
      else setMsg(r.result?.ok ?? "Done.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed");
    }
  };
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Admin" back />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {msg && <Text style={st.ok}>{msg}</Text>}
        <ErrorText>{err}</ErrorText>
        <Caps style={st.block}>Features</Caps>
        <View style={st.card}>
          {FEATURES.map((f, i) => (
            <Pressable
              key={f.key}
              onPress={async () => {
                tap();
                const on = !flags[f.key];
                setFlags((x) => ({ ...x, [f.key]: on }));
                await run("admin.adminSetFeature", f.key, on);
              }}
              style={[st.row, i > 0 && st.line]}
            >
              <Text style={st.label}>{f.title}</Text>
              <View style={[st.toggle, flags[f.key] && { backgroundColor: C.purple }]}>
                <View style={[st.knob, flags[f.key] && { transform: [{ translateX: 20 }] }]} />
              </View>
            </Pressable>
          ))}
        </View>
        <Caps style={st.block}>Notify everyone</Caps>
        <View style={st.card}>
          <Field label="Title" value={title} onChangeText={setTitle} maxLength={60} />
          <Field label="Message" value={body} onChangeText={setBody} maxLength={180} multiline />
          <Button title="Send to all users" kind="dark" disabled={!title.trim() || !body.trim()} onPress={() => void run("admin.adminBroadcast", title, body, "/")} />
        </View>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  block: { marginTop: 18, marginBottom: 10, marginLeft: 4 },
  card: { backgroundColor: C.white, borderRadius: R.lg, padding: 16, ...shadow },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 10 },
  line: { borderTopWidth: 1, borderTopColor: C.border },
  label: { flex: 1, fontSize: 15, fontWeight: "600", color: C.ink },
  toggle: { width: 46, height: 26, borderRadius: 13, backgroundColor: C.border, padding: 3 },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: C.white },
  ok: { backgroundColor: C.purpleSoft, color: C.purpleDeep, fontWeight: "700", padding: 10, borderRadius: R.sm },
});
