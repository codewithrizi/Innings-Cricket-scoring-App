import { useState } from "react";
import { ScrollView, View } from "react-native";
import { router } from "expo-router";
import { Plus } from "lucide-react-native";
import { useApi } from "../src/useApi";
import { Empty, Header, Pill, RoundButton, Segmented } from "../src/ui/kit";
import { Row, TeamBadge } from "../src/ui/bits";
import { C } from "../src/theme";

interface Club {
  id: string;
  name: string;
  city: string;
  logoUrl: string | null;
  primaryColor: string;
  isOwner: boolean;
  _count: { members: number };
}

export default function Clubs() {
  const [tab, setTab] = useState(0);
  const { data } = useApi<{ clubs: Club[] }>(tab === 1 ? "/api/native/clubs?mine=1" : "/api/native/clubs");
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header
        title="Clubs"
        back
        right={
          <RoundButton onPress={() => router.push("/club/edit")}>
            <Plus color={C.purple} size={22} />
          </RoundButton>
        }
      >
        <View style={{ marginTop: 10 }}>
          <Segmented options={["All", "Mine"]} value={tab} onChange={setTab} />
        </View>
      </Header>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>
        {(data?.clubs ?? []).length === 0 ? (
          <Empty title="No clubs" text="Create your club to run tournaments and series in its name." />
        ) : (
          data!.clubs.map((c) => (
            <Row key={c.id} left={<TeamBadge name={c.name} logo={c.logoUrl} color={c.primaryColor} />} title={c.name} sub={`${c.city} · ${c._count.members} members`} right={c.isOwner ? <Pill label="OWNER" tone="purple" /> : undefined} onPress={() => router.push(`/club/${c.id}`)} />
          ))
        )}
      </ScrollView>
    </View>
  );
}
