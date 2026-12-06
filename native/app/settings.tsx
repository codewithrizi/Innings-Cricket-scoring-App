import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Constants from "expo-constants";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { action } from "../src/api";
import { registerPush } from "../src/push";
import { useAuth } from "../src/auth";
import { Button, Caps, Header, tap } from "../src/ui/kit";
import { C, R, shadow } from "../src/theme";

function Toggle({ label, sub, value, onChange }: { label: string; sub?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable onPress={() => (tap(), onChange(!value))} style={st.row}>
      <View style={{ flex: 1 }}>
        <Text style={st.label}>{label}</Text>
        {sub ? <Text style={st.sub}>{sub}</Text> : null}
      </View>
      <View style={[st.toggle, value && { backgroundColor: C.purple }]}>
        <View style={[st.knob, value && { transform: [{ translateX: 20 }] }]} />
      </View>
    </Pressable>
  );
}

export default function Settings() {
  const { session } = useAuth();
  const [push, setPush] = useState(false);
  const [fun, setFun] = useState(true);
  useEffect(() => {
    if (!session) return;
    void registerPush(false).then(setPush);
    void action<boolean | null>("push.getFunReminders").then((r) => setFun(r.result !== false)).catch(() => undefined);
  }, [session]);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Settings" back />
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        {session && (
          <>
            <Caps style={st.block}>Notifications</Caps>
            <View style={st.card}>
              <Toggle label="Match and team notifications" sub="Results, approvals, when you're added to a team" value={push} onChange={async (v) => (v ? setPush(await registerPush(true)) : Alert.alert("Turn off in Android settings", "Open Settings → Apps → Innings → Notifications."))} />
              <View style={st.line} />
              <Toggle label="Fun reminders" sub="Missions and weekly nudges" value={fun} onChange={(v) => (setFun(v), void action("push.setFunReminders", v))} />
            </View>
          </>
        )}
        <Caps style={st.block}>App</Caps>
        <View style={st.card}>
          <Text style={st.label}>Version {Constants.expoConfig?.version ?? ""}</Text>
          <Text style={st.sub}>Matches you score are kept on this phone and upload when online.</Text>
          <Button
            title="Clear saved lists"
            kind="light"
            small
            onPress={async () => {
              const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith("innings.cache.") || k === "innings.feed" || k === "innings.me");
              await AsyncStorage.multiRemove(keys);
              Alert.alert("Done", "Lists will load fresh. Your matches are not touched.");
            }}
            style={{ marginTop: 12 }}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  block: { marginTop: 18, marginBottom: 10, marginLeft: 4 },
  card: { backgroundColor: C.white, borderRadius: R.lg, padding: 16, ...shadow },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 4 },
  label: { fontSize: 15, fontWeight: "700", color: C.ink },
  sub: { fontSize: 12, color: C.muted, marginTop: 2 },
  line: { height: 1, backgroundColor: C.border, marginVertical: 12 },
  toggle: { width: 46, height: 26, borderRadius: 13, backgroundColor: C.border, padding: 3 },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: C.white },
});
