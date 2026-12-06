import { ScrollView, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useApi } from "../../src/useApi";
import PlayerView, { type PlayerData } from "../../src/ui/PlayerView";
import { Empty, Header } from "../../src/ui/kit";
import { C } from "../../src/theme";

export default function Player() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { data, error } = useApi<PlayerData>(`/api/native/player/${encodeURIComponent(code)}`);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header back title={data?.name ?? "Player"} subtitle={data?.displayId} />
      {data ? (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          <PlayerView p={data} />
        </ScrollView>
      ) : error ? (
        <Empty title={error} />
      ) : null}
    </View>
  );
}
