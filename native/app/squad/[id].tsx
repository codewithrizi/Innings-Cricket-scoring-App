import { Alert, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { Copy, ImageIcon, Pencil, Send } from "lucide-react-native";
import { useApi } from "../../src/useApi";
import { SERVER } from "../../src/api";
import { Button, Caps, Empty, Header, Pill, RoundButton } from "../../src/ui/kit";
import { Avatar, Row, StatBox, TeamBadge } from "../../src/ui/bits";
import { C, R, shadow } from "../../src/theme";

export interface SquadData {
  id: string;
  code: string;
  name: string;
  shortName: string;
  logoUrl: string | null;
  color: string;
  city: string | null;
  captain: string | null;
  club: { id: string; name: string } | null;
  isCaptain: boolean;
  players: { id: string; name: string; userId: string | null; playerCode: string | null; photo: string | null; isCaptain: boolean; speciality: string; battingStyle: string; bowlingStyle: string; inviteToken: string | null }[];
  record: { played: number; won: number; lost: number; tied?: number } | null;
}

const ROLE: Record<string, string> = { BATTER: "Batter", BOWLER: "Bowler", ALL_ROUNDER: "All-rounder", WICKET_KEEPER: "Wicket-keeper" };

export default function Squad() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error } = useApi<SquadData>(`/api/native/squad/${id}`);
  if (!data)
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Header title="Team" back />
        {error ? <Empty title={error} /> : null}
      </View>
    );
  const unlinked = data.players.filter((p) => !p.userId && p.inviteToken);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header
        back
        title={data.name}
        subtitle={data.captain ? `Captain ${data.captain}` : undefined}
        right={
          data.isCaptain ? (
            <RoundButton onPress={() => router.push(`/squad/edit?id=${id}`)}>
              <Pencil color={C.purple} size={19} />
            </RoundButton>
          ) : undefined
        }
      />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <View style={st.hero}>
          <TeamBadge name={data.name} short={data.shortName} logo={data.logoUrl} color={data.color} size={72} />
          <View style={{ flex: 1 }}>
            <Text style={st.heroName}>{data.name}</Text>
            <Text style={st.heroSub}>{[data.city, data.club?.name, `${data.players.length} players`].filter(Boolean).join(" · ")}</Text>
          </View>
        </View>

        <View style={st.code}>
          <View style={{ flex: 1 }}>
            <Caps>Team ID</Caps>
            <Text style={st.codeText}>{data.code}</Text>
            <Text style={st.codeHint}>Give it to a tournament organiser to enter this team.</Text>
          </View>
          <RoundButton onPress={() => void Clipboard.setStringAsync(data.code).then(() => Alert.alert("Copied", data.code))}>
            <Copy color={C.purple} size={18} />
          </RoundButton>
        </View>

        {data.record && data.record.played > 0 && (
          <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
            <StatBox label="Played" value={data.record.played} />
            <StatBox label="Won" value={data.record.won} accent />
            <StatBox label="Lost" value={data.record.lost} />
          </View>
        )}

        {data.players.length > 0 && <Button title="Squad poster" kind="light" icon={<ImageIcon color={C.ink} size={18} />} onPress={() => router.push(`/poster/squad?kind=team&id=${id}`)} style={{ marginTop: 14 }} />}

        <Caps style={st.block}>Players</Caps>
        {data.players.map((p) => (
          <Row
            key={p.id}
            left={<Avatar uri={p.photo} name={p.name} />}
            title={p.name}
            sub={`${ROLE[p.speciality] ?? p.speciality}${p.playerCode ? ` · @${p.playerCode}` : ""}`}
            right={p.isCaptain ? <Pill label="C" tone="purple" /> : p.userId ? undefined : <Pill label="NOT LINKED" />}
            onPress={p.playerCode ? () => router.push(`/player/${p.playerCode}`) : undefined}
          />
        ))}

        {data.isCaptain && unlinked.length > 0 && (
          <>
            <Caps style={st.block}>Invite players to link their account</Caps>
            <Text style={st.codeHint}>Linked players keep their career stats. Send each player their own link.</Text>
            {unlinked.map((p) => (
              <Row
                key={p.id}
                title={p.name}
                sub="Send invite link"
                right={<Send color={C.purple} size={18} />}
                onPress={() => void Share.share({ message: `${p.name}, join ${data.name} on Innings so your runs and wickets go to your profile: ${SERVER}/join-player/${p.inviteToken}` })}
              />
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  hero: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 4 },
  heroName: { fontSize: 24, fontWeight: "900", color: C.ink, letterSpacing: -0.5 },
  heroSub: { fontSize: 13, color: C.muted, marginTop: 3 },
  code: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.white, borderRadius: R.lg, padding: 16, marginTop: 16, ...shadow },
  codeText: { fontSize: 24, fontWeight: "900", color: C.purple, letterSpacing: 1, marginTop: 2 },
  codeHint: { fontSize: 12, color: C.muted, marginTop: 4, lineHeight: 17 },
  block: { marginTop: 22, marginBottom: 10, marginLeft: 4 },
});
