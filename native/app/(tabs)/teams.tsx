import { useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { Plus, Users } from "lucide-react-native";
import { useApi } from "../../src/useApi";
import { useAuth } from "../../src/auth";
import { Button, Empty, Header, Pill, RoundButton, SectionTitle } from "../../src/ui/kit";
import { Row, TeamBadge } from "../../src/ui/bits";
import { C } from "../../src/theme";

interface Data {
  signedIn: boolean;
  me?: string;
  teams: { id: string; code: string; name: string; shortName: string; logoUrl: string | null; primaryColor: string; ownerId: string; city: string | null; _count: { players: number } }[];
  entries: { id: string; name: string; shortName: string; logoUrl: string | null; primaryColor: string; registrationStatus: string; captainId: string | null; tournament: { id: string; title: string } }[];
}

const REG: Record<string, { label: string; tone: "grey" | "purple" | "gold" | "red" }> = {
  APPROVED: { label: "IN", tone: "purple" },
  SUBMITTED: { label: "PENDING", tone: "gold" },
  DRAFT: { label: "DRAFT", tone: "grey" },
  INVITED: { label: "INVITED", tone: "grey" },
  REJECTED: { label: "REJECTED", tone: "red" },
};

export default function Teams() {
  const { session } = useAuth();
  const { data, reload, offline } = useApi<Data>(session ? "/api/native/teams" : null);
  const [refreshing, setRefreshing] = useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header
        large
        title="Teams"
        subtitle={offline ? "Offline: showing last saved" : "Your teams and squads"}
        right={
          <RoundButton onPress={() => router.push(session ? "/squad/edit" : "/login")}>
            <Plus color={C.purple} size={22} />
          </RoundButton>
        }
      />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => (setRefreshing(true), await reload(), setRefreshing(false))} />}>
        {!session ? (
          <Empty icon={<Users color={C.faint} size={34} />} title="Sign in to create and manage teams" action={<Button title="Sign in" onPress={() => router.push("/login")} style={{ marginTop: 14, alignSelf: "stretch" }} />} />
        ) : (
          <>
            <SectionTitle>My teams</SectionTitle>
            {(data?.teams ?? []).length === 0 ? (
              <Empty title="No teams yet" text="Create a team once, add players, and use its Team ID in any tournament." action={<Button title="Create team" onPress={() => router.push("/squad/edit")} style={{ marginTop: 12, alignSelf: "stretch" }} />} />
            ) : (
              data!.teams.map((t) => (
                <Row
                  key={t.id}
                  left={<TeamBadge name={t.name} short={t.shortName} logo={t.logoUrl} color={t.primaryColor} />}
                  title={t.name}
                  sub={`${t.code} · ${t._count.players} players${t.ownerId === data!.me ? " · Captain" : ""}`}
                  onPress={() => router.push(`/squad/${t.id}`)}
                />
              ))
            )}
            {(data?.entries ?? []).length > 0 && (
              <>
                <SectionTitle>In tournaments</SectionTitle>
                {data!.entries.map((e) => (
                  <Row
                    key={e.id}
                    left={<TeamBadge name={e.name} short={e.shortName} logo={e.logoUrl} color={e.primaryColor} />}
                    title={e.name}
                    sub={e.tournament.title}
                    right={<Pill label={REG[e.registrationStatus]?.label ?? e.registrationStatus} tone={REG[e.registrationStatus]?.tone ?? "grey"} />}
                    onPress={() => router.push(`/entry/${e.id}`)}
                  />
                ))}
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}
