import { useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { Camera, Check } from "lucide-react-native";
import { useApi } from "../../../src/useApi";
import { action } from "../../../src/api";
import { pickPhoto } from "../../../src/photos";
import { Button, Caps, Empty, ErrorText, Field, Header } from "../../../src/ui/kit";
import { Row, TeamBadge } from "../../../src/ui/bits";
import { C, R, shadow } from "../../../src/theme";

interface T {
  title: string;
  registration: { on: boolean; state: { open: boolean; reason: string | null } | null; entryFee: number | null; methods: { method: string; title: string; account: string; bank?: string }[]; paymentLink: string | null; prizeInfo: string | null; note: string | null; contactPhone: string | null };
}
interface Mine {
  me?: string;
  teams: { id: string; name: string; shortName: string; logoUrl: string | null; primaryColor: string; ownerId: string; _count: { players: number } }[];
}

/** Register one of your teams for a tournament (with the entry fee payment if there is one). */
export default function Register() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: t } = useApi<T>(`/api/native/tournament/${id}`);
  const { data: mine } = useApi<Mine>("/api/native/teams");
  const [team, setTeam] = useState<string | null>(null);
  const [ref, setRef] = useState("");
  const [proof, setProof] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  if (!t) return <View style={{ flex: 1, backgroundColor: C.bg }}><Header title="Register" back /></View>;
  const reg = t.registration;
  const owned = (mine?.teams ?? []).filter((x) => x.ownerId === mine?.me);

  if (done)
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Header title="Register" back />
        <Empty icon={<Check color={C.purple} size={40} />} title="Registered!" text={done} action={<Button title="Back to tournament" onPress={() => router.back()} style={{ marginTop: 14, alignSelf: "stretch" }} />} />
      </View>
    );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Register your team" subtitle={t.title} back />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {!reg.state?.open ? (
          <Empty title={reg.state?.reason ?? "Registration is closed."} />
        ) : (
          <>
            {(reg.entryFee || reg.prizeInfo || reg.note) && (
              <View style={st.card}>
                {reg.entryFee ? <Text style={st.fee}>Entry fee Rs {reg.entryFee.toLocaleString()}</Text> : <Text style={st.fee}>Free entry</Text>}
                {reg.prizeInfo ? <Text style={st.text}>🏆 {reg.prizeInfo}</Text> : null}
                {reg.note ? <Text style={st.text}>{reg.note}</Text> : null}
                {reg.contactPhone ? <Text style={st.text}>Contact: {reg.contactPhone}</Text> : null}
              </View>
            )}

            <Caps style={st.block}>Which team?</Caps>
            {owned.length === 0 ? (
              <Empty title="You need a team first" text="Create your team with its players, then register it here." action={<Button title="Create team" onPress={() => router.push("/squad/edit")} style={{ marginTop: 12, alignSelf: "stretch" }} />} />
            ) : (
              owned.map((x) => (
                <Row key={x.id} left={<TeamBadge name={x.name} short={x.shortName} logo={x.logoUrl} color={x.primaryColor} />} title={x.name} sub={`${x._count.players} players`} right={team === x.id ? <Check color={C.purple} size={20} /> : undefined} onPress={() => setTeam(x.id)} />
              ))
            )}

            {!!reg.entryFee && (
              <>
                <Caps style={st.block}>Pay the entry fee</Caps>
                {reg.methods.map((m, i) => (
                  <Pressable key={i} onPress={() => void Clipboard.setStringAsync(m.account)} style={st.method}>
                    <Text style={st.mTitle}>{m.method}</Text>
                    <Text style={st.mAcc}>{m.account}</Text>
                    <Text style={st.mSub}>
                      {m.title}
                      {m.bank ? ` · ${m.bank}` : ""} · tap to copy
                    </Text>
                  </Pressable>
                ))}
                {reg.paymentLink && <Button title="Open payment link" kind="light" onPress={() => void Linking.openURL(reg.paymentLink!)} style={{ marginBottom: 10 }} />}
                <Field label="Transaction ID" value={ref} onChangeText={setRef} placeholder="From your payment message" />
                <Button title={proof ? "Screenshot added ✓" : "Add payment screenshot"} kind="light" icon={<Camera color={C.ink} size={16} />} onPress={async () => setProof((await pickPhoto({ square: false })) ?? proof)} />
              </>
            )}
            <View style={{ height: 12 }} />
            <Field label="Message to the organiser (optional)" value={msg} onChangeText={setMsg} maxLength={300} />
            <Button
              title="Register team"
              loading={busy}
              disabled={!team}
              onPress={async () => {
                setBusy(true);
                setErr(null);
                try {
                  const r = await action<{ ok?: string; error?: string }>("registration.registerTeam", id, JSON.stringify({ teamId: team, paymentRef: ref, proof, message: msg }));
                  if (r.result?.error) setErr(r.result.error);
                  else setDone(r.result?.ok ?? "The organiser will approve your team.");
                } catch (e) {
                  setErr(e instanceof Error ? e.message : "Couldn't register.");
                }
                setBusy(false);
              }}
            />
            <ErrorText>{err}</ErrorText>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: C.white, borderRadius: R.lg, padding: 16, gap: 6, ...shadow },
  fee: { fontSize: 20, fontWeight: "900", color: C.purple },
  text: { fontSize: 14, color: C.ink2, lineHeight: 20 },
  block: { marginTop: 20, marginBottom: 10, marginLeft: 4 },
  method: { backgroundColor: C.white, borderRadius: R.md, padding: 14, marginBottom: 8, ...shadow },
  mTitle: { fontSize: 12, fontWeight: "800", color: C.muted, letterSpacing: 1 },
  mAcc: { fontSize: 18, fontWeight: "900", color: C.ink, marginTop: 2 },
  mSub: { fontSize: 12, color: C.muted, marginTop: 2 },
});
