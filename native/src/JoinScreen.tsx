import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { router } from "expo-router";
import { useAuth } from "./auth";
import { action } from "./api";
import { goWeb } from "./links";
import { Button, Empty, Header } from "./ui/kit";
import { C } from "./theme";

/** Opened from an invite link: sign in if needed, run the server's join step, open where it leads. */
export default function JoinScreen({ title, run }: { title: string; run: () => Promise<{ redirect?: string; result?: unknown }> }) {
  const { session } = useAuth();
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!session) return;
    void run()
      .then((r) => goWeb(r.redirect ?? null))
      .catch((e) => setErr(e instanceof Error ? e.message : "This link didn't work."));
  }, [session, run]);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title={title} back />
      {!session ? (
        <Empty title="Sign in to accept this invite" text="Your runs and wickets then go to your own profile." action={<Button title="Sign in" onPress={() => router.push("/login")} style={{ marginTop: 14, alignSelf: "stretch" }} />} />
      ) : err ? (
        <Empty title={err} />
      ) : (
        <View style={{ alignItems: "center", marginTop: 60, gap: 12 }}>
          <ActivityIndicator color={C.purple} />
          <Text style={{ color: C.muted }}>Joining…</Text>
        </View>
      )}
    </View>
  );
}

export { action };
