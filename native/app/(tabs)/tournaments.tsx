import { useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { Plus, Trophy } from "lucide-react-native";
import { useApi } from "../../src/useApi";
import { useAuth } from "../../src/auth";
import { Empty, Header, Pill, RoundButton, Segmented } from "../../src/ui/kit";
import { Row, TeamBadge } from "../../src/ui/bits";
import { C } from "../../src/theme";

interface T {
  id: string;
  title: string;
  city: string;
  format: string;
  oversPerInnings: number;
  status: string;
  ballType: string;
  _count: { teams: number };
}

const STATUS: Record<string, { label: string; tone: "grey" | "purple" | "red" | "gold" }> = {
  DRAFT: { label: "DRAFT", tone: "gold" },
  REGISTRATION: { label: "OPEN", tone: "purple" },
  ONGOING: { label: "LIVE", tone: "red" },
  COMPLETED: { label: "DONE", tone: "grey" },
  CANCELLED: { label: "CANCELLED", tone: "grey" },
};

export default function Tournaments() {
  const { session } = useAuth();
  const [tab, setTab] = useState(0);
  const { data, reload, offline } = useApi<{ tournaments: T[] }>(tab === 1 ? "/api/native/tournaments?mine=1" : "/api/native/tournaments");
  const [refreshing, setRefreshing] = useState(false);
  const list = data?.tournaments ?? [];
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header
        large
        title="Tournaments"
        subtitle={offline ? "Offline: showing last saved" : "Leagues, cups and series"}
        right={
          <RoundButton onPress={() => router.push(session ? "/tournament/new" : "/login")}>
            <Plus color={C.purple} size={22} />
          </RoundButton>
        }
      >
        {session && (
          <View style={{ marginTop: 14 }}>
            <Segmented options={["All", "Mine"]} value={tab} onChange={setTab} />
          </View>
        )}
      </Header>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => (setRefreshing(true), await reload(), setRefreshing(false))} />}>
        {list.length === 0 ? (
          <Empty icon={<Trophy color={C.faint} size={34} />} title={tab === 1 ? "You have no tournaments yet" : "No tournaments yet"} text="Create one: add teams, make fixtures and the points table updates by itself." />
        ) : (
          list.map((t) => (
            <Row
              key={t.id}
              left={<TeamBadge name={t.title} color={C.purple} size={44} />}
              title={t.title}
              sub={`${t.city} · ${t._count.teams} teams · ${t.oversPerInnings} ov`}
              right={<Pill label={STATUS[t.status]?.label ?? t.status} tone={STATUS[t.status]?.tone ?? "grey"} />}
              onPress={() => router.push(`/tournament/${t.id}`)}
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}
