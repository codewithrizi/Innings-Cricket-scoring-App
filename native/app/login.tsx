import { useState } from "react";
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Phone } from "lucide-react-native";
import { useAuth } from "../src/auth";
import { Button, ErrorText, Field } from "../src/ui/kit";
import { C } from "../src/theme";

/** Sign in with the phone's Google account (no browser) or phone + password. */
export default function Login() {
  const insets = useSafeAreaInsets();
  const { signInGoogle, signInPhone } = useAuth();
  const [busy, setBusy] = useState<"google" | "phone" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showPhone, setShowPhone] = useState(false);
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  const done = (err: string | null) => {
    setBusy(null);
    if (err === null) router.replace("/");
    else if (err) setError(err);
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: C.purple }}>
      <ScrollView contentContainerStyle={[st.wrap, { paddingTop: insets.top + 60, paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <View style={st.logoBox}>
          <Image source={require("../assets/icon.png")} style={st.logo} />
        </View>
        <Text style={st.title}>Innings</Text>
        <Text style={st.sub}>Score every ball. Follow every match.</Text>

        <View style={{ height: 48 }} />

        <Pressable
          disabled={!!busy}
          onPress={async () => {
            setError(null);
            setBusy("google");
            done(await signInGoogle());
          }}
          style={({ pressed }) => [st.google, { opacity: busy ? 0.6 : pressed ? 0.9 : 1 }]}
        >
          <Text style={st.gLetter}>G</Text>
          <Text style={st.googleText}>{busy === "google" ? "Signing in…" : "Continue with Google"}</Text>
        </Pressable>

        {!showPhone ? (
          <Pressable onPress={() => setShowPhone(true)} style={st.phoneLink}>
            <Phone color="rgba(255,255,255,0.8)" size={16} />
            <Text style={st.phoneLinkText}>Sign in with phone & password</Text>
          </Pressable>
        ) : (
          <View style={st.phoneCard}>
            <Field label="Phone number" placeholder="03XX XXXXXXX" keyboardType="phone-pad" value={phone} onChangeText={setPhone} autoComplete="tel" />
            <Field label="Password" placeholder="Your password" secureTextEntry value={password} onChangeText={setPassword} autoComplete="password" />
            <Button
              title="Sign in"
              loading={busy === "phone"}
              disabled={phone.trim().length < 7 || password.length < 6}
              onPress={async () => {
                setError(null);
                setBusy("phone");
                done(await signInPhone(phone.trim(), password));
              }}
            />
          </View>
        )}

        <ErrorText>{error}</ErrorText>

        <Pressable onPress={() => router.replace("/")} style={{ marginTop: 28, alignSelf: "center", padding: 8 }}>
          <Text style={st.skip}>Skip for now, just score a match</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  wrap: { paddingHorizontal: 24, flexGrow: 1 },
  logoBox: { alignSelf: "center", borderRadius: 28, overflow: "hidden", borderWidth: 2, borderColor: "rgba(255,255,255,0.3)" },
  logo: { width: 96, height: 96 },
  title: { color: C.white, fontSize: 34, fontWeight: "900", textAlign: "center", marginTop: 18 },
  sub: { color: "rgba(255,255,255,0.65)", fontSize: 15, textAlign: "center", marginTop: 6 },
  google: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12, backgroundColor: C.white, borderRadius: 16, paddingVertical: 16 },
  gLetter: { fontSize: 20, fontWeight: "900", color: C.blue },
  googleText: { fontSize: 16, fontWeight: "700", color: C.ink },
  phoneLink: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 18, padding: 8 },
  phoneLinkText: { color: "rgba(255,255,255,0.85)", fontSize: 15, fontWeight: "600" },
  phoneCard: { backgroundColor: C.white, borderRadius: 18, padding: 16, marginTop: 16 },
  skip: { color: C.white, textDecorationLine: "underline", fontSize: 14, fontWeight: "700" },
});
