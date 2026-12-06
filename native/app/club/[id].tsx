import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Pencil, Plus } from "lucide-react-native";
import { useApi } from "../../src/useApi";
import { action } from "../../src/api";
import { Button, Caps, Empty, Header, Pill, RoundButton } from "../../src/ui/kit";
import { Avatar, Row, StatBox, TeamBadge } from "../../src/ui/bits";
import { C } from "../../src/theme";

interface Club {
  id: string;
  name: string;
  city: string;
  about: string | null;
  year: number | null;
  logoUrl: string | null;
  color: string;
  owner: string | null;
  followers: number;
  following: boolean;
  canEdit: boolean;
  canRun: boolean;
  tournaments: { id: string; title: string; status: string; seriesType: string | null; _count: { teams: number } }[];
  teams: { id: string; name: string; shortName: string; logoUrl: string | null; primaryColor: string; code: string }[];
  members: { id: string; name: string; role: string; playerCode: string | null; photo: string | null }[];
}

export default function ClubScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, reload } = useApi<Club>(`/api/native/club/${id}`);
  const [busy, setBusy] = useState(false);
  if (!data)
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Header title="Club" back />
        {error ? <Empty title={error} /> : null}
      </View>
    );
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header
        back
        title={data.name}
        subtitle={data.city}
        right={
          data.canEdit ? (
            <RoundButton onPress={() => router.push(`/club/edit?id=${id}`)}>
              <Pencil color={C.purple} size={19} />
            </RoundButton>
          ) : undefined
        }
      />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <View style={st.hero}>
          <TeamBadge name={data.name} logo={data.logoUrl} color={data.color} size={72} />
          <View style={{ flex: 1 }}>
            <Text style={st.name}>{data.name}</Text>
            <Text style={st.sub}>{[data.city, data.year ? `Since ${data.year}` : null, data.owner ? `Owner ${data.owner}` : null].filter(Boolean).join(" · ")}</Text>
          </View>
        </View>
        {data.about ? <Text style={st.about}>{data.about}</Text> : null}
        <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
          <StatBox label="Members" value={data.members.length} />
          <StatBox label="Followers" value={data.followers} />
          <StatBox label="Events" value={data.tournaments.length} />
        </View>
        <Button
          title={data.following ? "Following ✓" : "Follow club"}
          kind={data.following ? "light" : "primary"}
          loading={busy}
          onPress={async () => {
            setBusy(true);
            await action("team.toggleFollowClub", id).catch(() => undefined);
            await reload();
            setBusy(false);
          }}
          style={{ marginTop: 14 }}
        />
        {data.canRun && <Button title="New tournament or series" kind="dark" icon={<Plus color={C.white} size={18} />} onPress={() => router.push(`/tournament/new?club=${id}`)} style={{ marginTop: 10 }} />}

        <Caps style={st.block}>Tournaments & series</Caps>
        {data.tournaments.length === 0 ? <Text style={st.sub}>Nothing yet.</Text> : data.tournaments.map((t) => <Row key={t.id} title={t.title} sub={`${t.seriesType ? "Series" : "Tournament"} · ${t._count.teams} teams`} right={t.status === "DRAFT" ? <Pill label="DRAFT" tone="gold" /> : undefined} onPress={() => router.push(`/tournament/${t.id}`)} />)}

        {data.teams.length > 0 && (
          <>
            <Caps style={st.block}>Teams</Caps>
            {data.teams.map((t) => (
              <Row key={t.id} left={<TeamBadge name={t.name} short={t.shortName} logo={t.logoUrl} color={t.primaryColor} />} title={t.name} sub={t.code} onPress={() => router.push(`/squad/${t.id}`)} />
            ))}
          </>
        )}

        <Caps style={st.block}>Members</Caps>
        {data.members.map((m) => (
          <Row key={m.id} left={<Avatar uri={m.photo} name={m.name} size={40} />} title={m.name} sub={m.role.replace("_", " ").toLowerCase()} onPress={m.playerCode ? () => router.push(`/player/${m.playerCode}`) : undefined} />
        ))}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  hero: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 4 },
  name: { fontSize: 24, fontWeight: "900", color: C.ink, letterSpacing: -0.5 },
  sub: { fontSize: 13, color: C.muted, marginTop: 3 },
  about: { fontSize: 14, color: C.ink2, marginTop: 12, lineHeight: 20 },
  block: { marginTop: 22, marginBottom: 10, marginLeft: 4 },
});
