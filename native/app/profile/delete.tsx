import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { action, form } from "../../src/api";
import { useAuth } from "../../src/auth";
import { Button, ErrorText, Field, Header } from "../../src/ui/kit";
import { C, R } from "../../src/theme";

export default function DeleteAccount() {
  const { signOut } = useAuth();
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Delete account" back />
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <View style={st.warn}>
          <Text style={st.title}>This can't be undone</Text>
          <Text style={st.text}>Your profile and career stats are deleted. Tournaments you organise and teams you own are removed too. Teams you only played for keep your name as a player without an account.</Text>
        </View>
        <Field label='Type "DELETE" to confirm' value={confirm} onChangeText={setConfirm} autoCapitalize="characters" />
        <Button
          title="Delete my account"
          kind="danger"
          loading={busy}
          disabled={confirm.trim().toUpperCase() !== "DELETE"}
          onPress={async () => {
            setBusy(true);
            setErr(null);
            try {
              const r = await action<{ error?: string } | null>("player.deleteAccount", null, form({ confirm }));
              if (r.result?.error) setErr(r.result.error);
              else {
                await signOut();
                router.replace("/");
              }
            } catch (e) {
              setErr(e instanceof Error ? e.message : "Couldn't delete.");
            }
            setBusy(false);
          }}
        />
        <ErrorText>{err}</ErrorText>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  warn: { backgroundColor: C.redSoft, borderRadius: R.lg, padding: 16, marginBottom: 18 },
  title: { fontSize: 17, fontWeight: "800", color: C.red },
  text: { fontSize: 14, color: C.ink2, marginTop: 6, lineHeight: 20 },
});
