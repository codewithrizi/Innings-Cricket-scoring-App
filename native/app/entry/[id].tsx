import { useState } from "react";
import { Alert, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { ImageIcon, Send, Shield } from "lucide-react-native";
import { useApi } from "../../src/useApi";
import { action, form, SERVER } from "../../src/api";
import { Button, Caps, Empty, ErrorText, Header, Pill } from "../../src/ui/kit";
import { Avatar, Row, TeamBadge } from "../../src/ui/bits";
import { C, R, shadow } from "../../src/theme";

interface Entry {
  id: string;
  name: string;
  shortName: string;
  logoUrl: string | null;
  color: string;
  status: string;
  captain: string | null;
  tournament: { id: string; title: string };
  isCaptain: boolean;
  isViceCaptain: boolean;
  isHead: boolean;
  canPickViceCaptain: boolean;
  squad: { id: string; name: string; role: string; userId: string | null; inviteToken: string | null }[];
}

const STATUS: Record<string, { label: string; tone: "grey" | "purple" | "gold" | "red" }> = {
  APPROVED: { label: "APPROVED", tone: "purple" },
  SUBMITTED: { label: "WAITING FOR APPROVAL", tone: "gold" },
  DRAFT: { label: "DRAFT", tone: "grey" },
  INVITED: { label: "INVITED", tone: "grey" },
  REJECTED: { label: "REJECTED", tone: "red" },
};

/** A team in a tournament: squad, captain / vice-captain, approval (organiser). */
export default function EntryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, reload } = useApi<Entry>(`/api/native/entry/${id}`);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const run = async (key: string, name: string, ...args: unknown[]) => {
    setBusy(key);
    setErr(null);
    try {
      const r = await action<{ error?: string } | null>(name, ...args);
      if (r.result && typeof r.result === "object" && r.result.error) setErr(r.result.error);
      await reload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong");
    }
    setBusy(null);
  };

  if (!data)
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Header title="Team" back />
        {error ? <Empty title={error} /> : null}
      </View>
    );
  const leads = data.isCaptain || data.isViceCaptain;
  const manage = leads || data.isHead;
  const vc = data.squad.find((p) => p.role === "VICE_CAPTAIN");

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header back title={data.name} subtitle={data.tournament.title} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <View style={st.hero}>
          <TeamBadge name={data.name} short={data.shortName} logo={data.logoUrl} color={data.color} size={68} />
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={st.name}>{data.name}</Text>
            <Pill label={STATUS[data.status]?.label ?? data.status} tone={STATUS[data.status]?.tone ?? "grey"} />
          </View>
        </View>

        {data.isHead && data.status === "SUBMITTED" && (
          <View style={st.review}>
            <Text style={st.reviewTitle}>Approve this team?</Text>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
              <Button title="Reject" kind="light" loading={busy === "rej"} onPress={() => void run("rej", "team.reviewTeam", id, "REJECT", null, form({}))} style={{ flex: 1 }} />
              <Button title="Approve" loading={busy === "app"} onPress={() => void run("app", "team.reviewTeam", id, "APPROVE", null, form({}))} style={{ flex: 1 }} />
            </View>
          </View>
        )}

        {manage && <Button title="Edit team & squad" kind="dark" onPress={() => router.push(`/entry/edit?id=${id}`)} style={{ marginTop: 14 }} />}
        {manage && data.squad.length > 0 && <Button title="Squad poster" kind="light" icon={<ImageIcon color={C.ink} size={18} />} onPress={() => router.push(`/poster/squad?kind=entry&id=${id}`)} style={{ marginTop: 10 }} />}
        <ErrorText>{err}</ErrorText>

        <Caps style={st.block}>Squad ({data.squad.length})</Caps>
        {data.squad.map((p) => (
          <Row
            key={p.id}
            left={<Avatar name={p.name} size={40} />}
            title={p.name}
            sub={p.role === "TEAM_CAPTAIN" ? "Captain" : p.role === "VICE_CAPTAIN" ? "Vice-captain" : p.userId ? "Linked" : "Not linked"}
            right={
              data.canPickViceCaptain && p.role !== "TEAM_CAPTAIN" ? (
                <Button
                  title={p.role === "VICE_CAPTAIN" ? "VC ✓" : "Make VC"}
                  small
                  kind={p.role === "VICE_CAPTAIN" ? "primary" : "light"}
                  loading={busy === `vc${p.id}`}
                  onPress={() => void run(`vc${p.id}`, "team.setViceCaptain", id, p.role === "VICE_CAPTAIN" ? null : p.id)}
                />
              ) : p.role === "VICE_CAPTAIN" ? (
                <Shield color={C.purple} size={18} />
              ) : undefined
            }
          />
        ))}
        {!data.canPickViceCaptain && vc && leads && <Text style={st.hint}>Only the captain or organiser can change the vice-captain.</Text>}

        {manage && data.squad.some((p) => !p.userId && p.inviteToken) && (
          <>
            <Caps style={st.block}>Invite players to link their account</Caps>
            {data.squad
              .filter((p) => !p.userId && p.inviteToken)
              .map((p) => (
                <Row
                  key={p.id}
                  title={p.name}
                  sub="Send invite link"
                  right={<Send color={C.purple} size={18} />}
                  onPress={() => void Share.share({ message: `${p.name}, link your Innings account to ${data.name} (${data.tournament.title}): ${SERVER}/join-squad/p/${p.inviteToken}` })}
                />
              ))}
          </>
        )}
        {data.isCaptain && data.status !== "APPROVED" && data.status !== "REJECTED" && (
          <Button
            title="Withdraw registration"
            kind="ghost"
            onPress={() => Alert.alert("Withdraw?", "Your team leaves this tournament.", [{ text: "Cancel", style: "cancel" }, { text: "Withdraw", style: "destructive", onPress: () => void run("wd", "registration.withdrawRegistration", id) }])}
            style={{ marginTop: 14 }}
          />
        )}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  hero: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 4 },
  name: { fontSize: 24, fontWeight: "900", color: C.ink, letterSpacing: -0.5 },
  review: { backgroundColor: C.goldSoft, borderRadius: R.lg, padding: 16, marginTop: 16 },
  reviewTitle: { fontSize: 16, fontWeight: "800", color: "#8A6200" },
  block: { marginTop: 22, marginBottom: 10, marginLeft: 4 },
  hint: { fontSize: 12, color: C.muted, marginTop: 4, marginLeft: 4 },
  card: { backgroundColor: C.white, borderRadius: R.lg, padding: 16, ...shadow },
});
