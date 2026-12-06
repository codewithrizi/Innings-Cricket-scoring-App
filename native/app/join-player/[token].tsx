import { useCallback } from "react";
import { useLocalSearchParams } from "expo-router";
import JoinScreen, { action } from "../../src/JoinScreen";

export default function JoinPlayer() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const run = useCallback(() => action("player.joinPlayer", token), [token]);
  return <JoinScreen title="Join team" run={run} />;
}
